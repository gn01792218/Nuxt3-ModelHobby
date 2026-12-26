import { setNoStore } from '@/server/utils/order'
import { changePaymentAccounts, findPaymentAccountOrThrow, getPaymentAccountSetting } from '@/server/utils/paymentAccountAdmin'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 切換使用中的收款帳號（其他組一律改成未使用）；待匯款訂單會跟著顯示新帳號，買家匯款用的欄位有變時寄信通知站長與這些買家
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    const id = parsePositiveInt(event.context.params?.id)
    await changePaymentAccounts(async (tx) => {
        const account = await findPaymentAccountOrThrow(tx, id)
        await tx.shopPaymentAccount.updateMany({ where: { isActive: true, id: { not: account.id } }, data: { isActive: false } })
        await tx.shopPaymentAccount.update({ where: { id: account.id }, data: { isActive: true } })
    })
    return await getPaymentAccountSetting()
})
