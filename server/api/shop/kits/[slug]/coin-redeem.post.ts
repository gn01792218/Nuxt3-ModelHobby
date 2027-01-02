import { requireUser, setNoStore } from '@/server/utils/order'
import { redeemKitWithCoins } from '@/server/utils/kitShop'

// 用模幣兌換一盒數位套件：開放 Email 已驗證的會員，userId 與 Email 一律取自 token；跟下單共用頻率限制；兌換價、限量、休假與餘額都在 server 檢查
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    enforceOrderCreateRateLimit(event, user.id)
    setNoStore(event)
    const slug = getRouterParam(event, 'slug') ?? ''
    if (!/^[a-z0-9-]{1,60}$/.test(slug)) throw createError({ statusCode: 404, message: '找不到這盒套件' })
    const body = (await readBody(event).catch(() => null) ?? {}) as Record<string, unknown>
    return await redeemKitWithCoins(user, slug, body.expectedCoinPrice)
})
