import { getPublicShippingFeeTable } from '@/server/utils/shippingFee'

// 超商運費級距表與取貨方式的啟用狀態：公開（商品頁、條款、購物車、結帳都會顯示），只有級距上限、運費與關閉的取貨方式，走公開快取
export default defineEventHandler(async () => {
    return await getPublicShippingFeeTable()
})
