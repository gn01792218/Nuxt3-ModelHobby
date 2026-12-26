import type { Prisma } from '@prisma/client'
import { prisma } from '@/server/utils/prisma'
import { orderSelect, pendingTransferOrderWhere } from '@/server/utils/order'
import { sendOrderMails, sendOwnerMail } from '@/server/utils/orderMail'
import { getActivePaymentInfo, paymentInfoSelect } from '@/server/utils/paymentAccount'
import { buildPaymentInfoChangedMail, OrderMailEvent } from '~/utils/orderMail'
import { isPaymentInfoConfigured, isSamePaymentInfo } from '~/utils/shopPaymentInfo'
import type { Order, PaymentAccountSetting, ShopPaymentAccount, ShopPaymentInfo } from '~/types/order'

// 站長管理收款帳號用（呼叫端第一行要先 requireOwner）

const paymentAccountSelect = { id: true, label: true, isActive: true, ...paymentInfoSelect } satisfies Prisma.ShopPaymentAccountSelect

// 站長的收款帳號設定（清單＋待匯款訂單數），讀取與各個寫入 API 都回傳這個
export async function getPaymentAccountSetting(): Promise<PaymentAccountSetting> {
    const [accounts, pendingTransferOrders] = await prisma.$transaction([
        prisma.shopPaymentAccount.findMany({ select: paymentAccountSelect, orderBy: { id: 'asc' } }),
        prisma.order.count({ where: pendingTransferOrderWhere }),
    ])
    return { accounts: accounts as ShopPaymentAccount[], pendingTransferOrders }
}

// 收款帳號的寫入一律經過這裡、排隊處理：同時切換或新增也不會出現兩組使用中
// fn 執行完比對前後的使用中帳號，買家匯款用的欄位有變才寄通知（已經存成功，寄信失敗不讓 API 回錯誤）
export async function changePaymentAccounts(fn: (tx: Prisma.TransactionClient) => Promise<void>) {
    const { before, after } = await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('shop-payment-account'))`
        const before = await getActivePaymentInfo(tx)
        await fn(tx)
        return { before, after: await getActivePaymentInfo(tx) }
    })
    if (!isSamePaymentInfo(before, after)) {
        await notifyPaymentInfoChanged(before, after).catch(error => console.error('[paymentAccount] 寄送變更通知失敗', error))
    }
}

// 寄信給站長（帳號只寫末四碼），並通知待匯款訂單的買家改匯新帳號；改成沒有使用中帳號（暫停收款）時不通知買家，由站長自行聯絡
async function notifyPaymentInfoChanged(before: ShopPaymentInfo, after: ShopPaymentInfo) {
    const { public: { siteUrl } } = useRuntimeConfig()
    const orders = isPaymentInfoConfigured(after)
        ? await prisma.order.findMany({ where: pendingTransferOrderWhere, select: orderSelect }) as unknown as Order[]
        : []
    await Promise.all([
        sendOwnerMail(buildPaymentInfoChangedMail(before, after, { changedAt: new Date(), notifiedOrders: orders.length, settingUrl: `${siteUrl}/User/MyModel/Shop` })),
        ...orders.map(order => sendOrderMails([OrderMailEvent.收款帳號更新], order)),
    ])
}

// 找不到指定的收款帳號時回 404（已被刪除或 id 不合法）
export async function findPaymentAccountOrThrow(tx: Prisma.TransactionClient, id: number | null) {
    const account = id ? await tx.shopPaymentAccount.findUnique({ where: { id }, select: { id: true, isActive: true } }) : null
    if (!account) throw createError({ statusCode: 404, message: '找不到這組收款帳號，可能已被刪除' })
    return account
}
