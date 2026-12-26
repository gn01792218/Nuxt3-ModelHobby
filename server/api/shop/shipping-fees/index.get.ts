import { getPublicShippingFeeTable } from '@/server/utils/shippingFee'

// 超商運費級距表：公開（商品頁、條款、購物車、結帳都會顯示），只有級距上限與運費，走公開快取
export default defineEventHandler(async () => {
    return await getPublicShippingFeeTable()
})
