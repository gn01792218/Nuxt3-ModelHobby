import { ShippingMethod } from '~/data/shop'
import { OrderStatus, PaymentMethod, type Order } from '~/types/order'
import type { PublicListing } from '~/types/shop'
import { buildListing } from './shopListings'

// 訂單假資料：預設為超商（7-11）待付款、一件 1000 元的商品
export function buildOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 1,
    orderNo: '261226-ABCDEFGH',
    status: OrderStatus.待付款,
    itemsTotal: 1000,
    shippingFee: 60,
    extraShippingFee: 0,
    extraFeeNote: null,
    extraFeePaid: true,
    extraTransferLast5: null,
    extraTransferAt: null,
    total: 1060,
    receiverName: '王小明',
    receiverPhone: '0912345678',
    receiverEmail: 'buyer@example.com',
    shippingMethod: ShippingMethod.SEVEN_ELEVEN,
    paymentMethod: PaymentMethod.匯款,
    cvsStoreId: '123456',
    cvsStoreName: '測試門市',
    meetupNote: null,
    meetupDate: null,
    meetupPlace: null,
    trackingNo: null,
    myshipUrl: null,
    transferLast5: null,
    transferAt: null,
    paidAt: null,
    expiresAt: '2026-12-27T00:00:00.000Z',
    shippedAt: null,
    arrivedAt: null,
    completedAt: null,
    cancelledAt: null,
    cancelReason: null,
    note: null,
    couponTitle: null,
    discount: 0,
    creditUsed: 0,
    pokeBuyCount: 0,
    pokeBuyAmount: 0,
    noRefundAgreedAt: null,
    createdAt: '2026-12-26T00:00:00.000Z',
    items: [{ id: 1, listingId: 1, modelId: 1, kitSlug: null, title: '虎式戰車', unitPrice: 1000, quantity: 1, image: null, imageType: null, meetupOnly: false, addOnQuantity: 0, addOnDiscount: 0, addOnTitle: null }],
    ...overrides,
  }
}

// 公開商品（購物車核對用）：沿用商品假資料，拿掉站長欄位
export function buildPublicListing(overrides: Parameters<typeof buildListing>[0] = {}): PublicListing {
  const { purchaseInfoId: _p, alsoOnShopee: _a, shopeePrice: _s, ...listing } = buildListing(overrides)
  return { ...listing, platformPrices: [] }
}
