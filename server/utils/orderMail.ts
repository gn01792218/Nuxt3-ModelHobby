import nodemailer from 'nodemailer'
import type { Transporter } from 'nodemailer'
import { buildOrderMail, OrderMailEvent, type OrderMailContext } from '~/utils/orderMail'
import { POKE_PAGE_PATH } from '~/utils/pokeGame'
import { STORE_CREDIT_PAGE_PATH } from '~/utils/storeCredit'
import { getAdminOrderPath, isMyshipShipping } from '~/utils/order'
import { getActivePaymentInfo } from '@/server/utils/paymentAccount'
import { getMailBrand } from '@/server/utils/siteSetting'
import type { Order } from '~/types/order'

// 訂單通知信：Gmail SMTP（runtimeConfig 的 gmailUser/gmailAppPassword，只放 server 端）
// 寄信失敗或沒設定只記錄錯誤，不影響訂單操作；買家的信只寄到下單帳號的 Email（receiverEmail 取自登入 token），不寄到使用者自填的地址
let transporter: Transporter | null = null
// SMTP 卡住時不能拖住 API（serverless 函式有執行時限，逾時會讓買家以為下單失敗而重送）：連線設短逾時，整批寄信最多等 MAIL_WAIT_MS 就先回應
const SMTP_TIMEOUT_MS = 5000
const MAIL_WAIT_MS = 6000

function getTransporter() {
    const { gmailUser, gmailAppPassword } = useRuntimeConfig()
    if (!gmailUser || !gmailAppPassword) return null
    transporter ??= nodemailer.createTransport({
        service: 'gmail',
        connectionTimeout: SMTP_TIMEOUT_MS,
        greetingTimeout: SMTP_TIMEOUT_MS,
        socketTimeout: SMTP_TIMEOUT_MS,
        auth: { user: gmailUser as string, pass: gmailAppPassword as string },
    })
    return transporter
}

// 最多等 MAIL_WAIT_MS，逾時就先讓 API 回應（寄信本身照常在背景繼續）
async function waitForMail(task: Promise<void>, label: string) {
    let timer: ReturnType<typeof setTimeout> | undefined
    const timeout = new Promise<void>((resolve) => {
        timer = setTimeout(() => {
            console.error('[orderMail] 寄送通知信逾時，先回應請求', label)
            resolve()
        }, MAIL_WAIT_MS)
    })
    await Promise.race([task, timeout])
    clearTimeout(timer)
}

const OWNER_EVENTS = new Set([
    OrderMailEvent.站長新訂單,
    OrderMailEvent.站長收到匯款回報,
    OrderMailEvent.站長訂單取消,
    OrderMailEvent.站長收到補匯回報,
    OrderMailEvent.站長買家確認收貨,
])
// 內文要附收款帳號的事件
const PAYMENT_EVENTS = new Set([OrderMailEvent.下單, OrderMailEvent.追加運費, OrderMailEvent.收款帳號更新])

type MailOrder = Parameters<typeof buildOrderMail>[1] & Pick<Order, 'receiverEmail'>

// extra：只有買家的信會用到的附加資訊（例如確認入帳時送的洞洞樂次數）
export async function sendOrderMails(events: OrderMailEvent[], order: MailOrder, extra: Pick<OrderMailContext, 'pokeChances'> = {}) {
    const mailer = getTransporter()
    if (!mailer || !events.length) return
    await waitForMail(deliver(mailer, events, order, extra), order.orderNo)
}

async function deliver(mailer: Transporter, events: OrderMailEvent[], order: MailOrder, extra: Pick<OrderMailContext, 'pokeChances'>) {
    const { gmailUser, ownerEmail, public: { siteUrl } } = useRuntimeConfig()
    try {
        //賣貨便訂單在賣貨便付款，信裡不放收款帳號
        const paymentInfo = events.some(event => PAYMENT_EVENTS.has(event)) && !isMyshipShipping(order.shippingMethod)
            ? await getActivePaymentInfo()
            : null
        const brand = await getMailBrand()
        const results = await Promise.allSettled(events.map(async (event) => {
            const isOwner = OWNER_EVENTS.has(event)
            const to = isOwner ? ownerEmail : order.receiverEmail
            if (!to) return
            const orderUrl = isOwner
                ? `${siteUrl}${getAdminOrderPath(order.orderNo)}`
                : `${siteUrl}/shop/order/${order.orderNo}`
            const { subject, text } = buildOrderMail(event, order, { orderUrl, paymentInfo, brand, ...(isOwner ? {} : { pokeChances: extra.pokeChances, pokeUrl: `${siteUrl}${POKE_PAGE_PATH}`, creditUrl: `${siteUrl}${STORE_CREDIT_PAGE_PATH}` }) })
            //站長的信設 Reply-To 為買家（下單帳號的 Email，取自登入 token），站長直接回覆就能聯絡買家；買家的信不設，不讓站長 Email 外流
            const replyTo = isOwner && order.receiverEmail ? order.receiverEmail : undefined
            await mailer.sendMail({ from: { name: brand, address: gmailUser as string }, to: to as string, subject, text, replyTo })
        }))
        for (const result of results) {
            if (result.status === 'rejected') console.error('[orderMail] 寄送通知信失敗', result.reason)
        }
    }
    catch (error) {
        console.error('[orderMail] 寄送通知信失敗', error)
    }
}

// 寄一封純文字信；沒設定寄件帳號時不寄，失敗只記錄錯誤
async function sendPlainMail(to: string, mail: { subject: string, text: string }, label: string) {
    const mailer = getTransporter()
    const { gmailUser } = useRuntimeConfig()
    if (!mailer || !to) return
    const brand = await getMailBrand()
    const task = mailer.sendMail({ from: { name: brand, address: gmailUser as string }, to, subject: mail.subject, text: mail.text })
        .then(() => undefined)
        .catch((error) => { console.error(`[orderMail] 寄送${label}失敗`, error) })
    await waitForMail(task, mail.subject)
}

// 寄給站長的系統通知（例如收款帳號變更），收件者固定是 runtimeConfig 的 ownerEmail
export async function sendOwnerMail(mail: { subject: string, text: string }) {
    const { ownerEmail } = useRuntimeConfig()
    await sendPlainMail(ownerEmail as string, mail, '站長通知信')
}

// 同一封信寄給多位會員（例如收到專屬優惠券）：收件者一律是會員登入帳號的 Email，由 server 查出，不採用使用者輸入的地址
// 可另外帶 HTML 版（內容要跟純文字版相同，使用者輸入的文字一律先經 escapeHtml），收信端不顯示 HTML 時看純文字版
// 每批 MAIL_BATCH_SIZE 封避免一次開太多 SMTP 連線；整批最多等 MAIL_WAIT_MS 就先回應，其餘在背景繼續寄，失敗只記錄錯誤
const MAIL_BATCH_SIZE = 5
export async function sendUserMails(recipients: string[], mail: { subject: string, text: string, html?: string }) {
    const mailer = getTransporter()
    const { gmailUser } = useRuntimeConfig()
    const targets = recipients.filter(Boolean)
    if (!mailer || !targets.length) return
    const brand = await getMailBrand()
    const task = (async () => {
        for (let index = 0; index < targets.length; index += MAIL_BATCH_SIZE) {
            const results = await Promise.allSettled(targets.slice(index, index + MAIL_BATCH_SIZE)
                .map(to => mailer.sendMail({ from: { name: brand, address: gmailUser as string }, to, subject: mail.subject, text: mail.text, html: mail.html })))
            for (const result of results) {
                if (result.status === 'rejected') console.error('[orderMail] 寄送會員通知信失敗', result.reason)
            }
        }
    })()
    await waitForMail(task, mail.subject)
}
