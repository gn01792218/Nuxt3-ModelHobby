import { setNoStore } from '@/server/utils/order'
import { changePaymentAccounts, findPaymentAccountOrThrow, getPaymentAccountSetting } from '@/server/utils/paymentAccountAdmin'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 刪除收款帳號；使用中的帳號不能刪（要先切換到別組或停用收款）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    const id = parsePositiveInt(event.context.params?.id)
    await changePaymentAccounts(async (tx) => {
        const account = await findPaymentAccountOrThrow(tx, id)
        if (account.isActive) throw createError({ statusCode: 409, message: '使用中的收款帳號不能刪除，請先切換到其他帳號或停用收款' })
        await tx.shopPaymentAccount.delete({ where: { id: account.id } })
    })
    return await getPaymentAccountSetting()
})
