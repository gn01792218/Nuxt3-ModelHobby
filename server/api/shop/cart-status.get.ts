import { prisma } from '@/server/utils/prisma'
import { releaseExpiredOrders, setNoStore } from '@/server/utils/order'
import { getCartListingStatus, parseCartStatusIds } from '~/utils/cart'

// 購物車狀態（公開，未登入也能用）：購物車裡公開列表查不到的商品，回傳是被搶先下單還是已無法購買，讓買家知道是哪一件
// 只回狀態與上架中商品的名稱（getCartListingStatus），不回價格、數量等其他欄位；一次最多 MAX_ORDER_ITEMS 個 id，一次查詢；不快取，結帳失敗後重查一定是最新狀態
export default defineEventHandler(async (event) => {
    const ids = parseCartStatusIds(getQuery(event).ids)
    if (!ids) throw createError({ statusCode: 400, message: '商品編號不正確' })
    setNoStore(event)
    //逾期未匯款的訂單先取消並釋放保留數量，避免把已釋放的商品說成被搶先下單
    await releaseExpiredOrders({ throttle: true })
    const listings = await prisma.listing.findMany({
        where: { id: { in: ids } },
        select: {
            id: true,
            status: true,
            title: true,
            quantity: true,
            reserved: true,
            model: { select: { name_zh: true, display_name: true } },
            purchaseInfo: { select: { status: true, amount: true } },
        },
    })
    const byId = new Map(listings.map(listing => [listing.id, listing]))
    return ids.map(id => getCartListingStatus(id, byId.get(id) ?? null))
})
