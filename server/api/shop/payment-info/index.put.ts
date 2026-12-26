import { prisma } from '@/server/utils/prisma'
import { orderSelect, pendingTransferOrderWhere, setNoStore } from '@/server/utils/order'
import { sendOrderMails, sendOwnerMail } from '@/server/utils/orderMail'
import { buildPaymentInfoChangedMail, OrderMailEvent } from '~/utils/orderMail'
import { isPaymentInfoConfigured, isSamePaymentInfo, normalizePaymentInfo, resolvePaymentInfo, validatePaymentInfo } from '~/utils/shopPaymentInfo'
import type { Order } from '~/types/order'

// 站長設定收款帳號（全站一筆），全部留空即清除（清除後結帳頁暫停下單）
// 銀行名稱一律由 server 依代碼從清單帶入；有變更時寄信通知站長，並通知待匯款訂單的買家改匯新帳號（寄信失敗不影響儲存）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    const info = resolvePaymentInfo(await readBody(event))
    const error = validatePaymentInfo(info)
    if (error) throw createError({ statusCode: 400, message: error })
    const before = normalizePaymentInfo(await prisma.shopPaymentInfo.findUnique({ where: { id: 1 } }))
    const saved = normalizePaymentInfo(await prisma.shopPaymentInfo.upsert({ where: { id: 1 }, update: info, create: { id: 1, ...info } }))
    if (!isSamePaymentInfo(before, saved)) {
        //已經存成功，通知失敗不能讓 API 回錯誤
        await notifyPaymentInfoChanged(before, saved).catch(error => console.error('[paymentInfo] 寄送變更通知失敗', error))
    }
    return saved
})

async function notifyPaymentInfoChanged(before: ReturnType<typeof normalizePaymentInfo>, after: ReturnType<typeof normalizePaymentInfo>) {
    const { public: { siteUrl } } = useRuntimeConfig()
    //清除帳號時不通知買家（沒有新帳號可匯），由站長自行聯絡
    const orders = isPaymentInfoConfigured(after)
        ? await prisma.order.findMany({ where: pendingTransferOrderWhere, select: orderSelect }) as unknown as Order[]
        : []
    await Promise.all([
        sendOwnerMail(buildPaymentInfoChangedMail(before, after, { changedAt: new Date(), notifiedOrders: orders.length, settingUrl: `${siteUrl}/User/MyModel/Shop` })),
        ...orders.map(order => sendOrderMails([OrderMailEvent.收款帳號更新], order)),
    ])
}
