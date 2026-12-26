import { setNoStore } from '@/server/utils/order'
import { changePaymentAccounts, findPaymentAccountOrThrow, getPaymentAccountSetting } from '@/server/utils/paymentAccountAdmin'
import { parsePositiveInt } from '~/utils/parsePositiveInt'
import { resolvePaymentAccountInput, validatePaymentAccount } from '~/utils/shopPaymentInfo'

// 編輯收款帳號；改的是使用中那組、且買家匯款用的欄位有變時才寄變更通知（改名稱或改備用帳號不通知）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    const id = parsePositiveInt(event.context.params?.id)
    const input = resolvePaymentAccountInput(await readBody(event))
    const error = validatePaymentAccount(input)
    if (error) throw createError({ statusCode: 400, message: error })
    await changePaymentAccounts(async (tx) => {
        const account = await findPaymentAccountOrThrow(tx, id)
        await tx.shopPaymentAccount.update({ where: { id: account.id }, data: input })
    })
    return await getPaymentAccountSetting()
})
