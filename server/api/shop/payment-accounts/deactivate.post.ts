import { setNoStore } from '@/server/utils/order'
import { changePaymentAccounts, getPaymentAccountSetting } from '@/server/utils/paymentAccountAdmin'

// 停用收款：所有帳號都改成未使用（帳號保留），結帳暫停到重新切換為止；寄信通知站長，不通知買家（沒有新帳號可匯，由站長自行聯絡）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    await changePaymentAccounts(async (tx) => {
        await tx.shopPaymentAccount.updateMany({ where: { isActive: true }, data: { isActive: false } })
    })
    return await getPaymentAccountSetting()
})
