import { requireUser, setNoStore } from '@/server/utils/order'
import { redeemCoinCode } from '@/server/utils/coupon'
import { getCoinSummary } from '@/server/utils/coin'
import { findGrantableAuthUsers } from '@/server/utils/memberAdmin'
import { normalizeCouponCode } from '~/utils/coupon'

// 會員輸入只送模幣的優惠碼領取模幣：userId 與 Email 只取自 token 對應的帳號，Email 要已驗證
// 不同代碼跟結帳輸入優惠碼共用同一組猜碼次數限制；查不到、停用、不在期間內的代碼一律回同一句，不透露代碼是否存在
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    setNoStore(event)
    enforceCoinRedeemRateLimit(event, user.id)
    const body = await readBody(event)
    if (typeof body?.code !== 'string' || !body.code.trim()) throw createError({ statusCode: 400, message: '請輸入優惠碼' })
    const code = normalizeCouponCode(body.code)
    if (!code) throw createError({ statusCode: 400, message: '這個優惠碼無效或已過期' })
    enforceCouponCodeRateLimit(event, user.id, code)
    const [authUser] = await findGrantableAuthUsers([user.id], [])
    if (!authUser?.email) throw createError({ statusCode: 403, message: '請先完成 Email 驗證再領取模幣' })
    const coins = await redeemCoinCode({ id: user.id, email: authUser.email }, code)
    return { coins, summary: await getCoinSummary(user.id) }
})
