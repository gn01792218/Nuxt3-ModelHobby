import { setNoStore } from '@/server/utils/order'
import { changePaymentAccounts, getPaymentAccountSetting } from '@/server/utils/paymentAccountAdmin'
import { PAYMENT_ACCOUNT_LIMIT, resolvePaymentAccountInput, validatePaymentAccount } from '~/utils/shopPaymentInfo'

// 新增收款帳號；目前沒有使用中的帳號時直接設成使用中（會寄變更通知），否則只是存起來備用、要手動切換
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    const input = resolvePaymentAccountInput(await readBody(event))
    const error = validatePaymentAccount(input)
    if (error) throw createError({ statusCode: 400, message: error })
    await changePaymentAccounts(async (tx) => {
        const [count, activeCount] = await Promise.all([
            tx.shopPaymentAccount.count(),
            tx.shopPaymentAccount.count({ where: { isActive: true } }),
        ])
        if (count >= PAYMENT_ACCOUNT_LIMIT) throw createError({ statusCode: 409, message: `收款帳號最多 ${PAYMENT_ACCOUNT_LIMIT} 組，請先刪除不用的帳號` })
        await tx.shopPaymentAccount.create({ data: { ...input, isActive: activeCount === 0 } })
    })
    return await getPaymentAccountSetting()
})
