import { afterEach, describe, expect, it, vi } from 'vitest'
import { ALL_SHIPPING_METHODS, DEFAULT_SHIPPING_FEE_TABLE, ShippingMethod } from '~/data/shop'
import { OrderAction, OrderStatus, PaymentMethod } from '~/types/order'
import {
  HOLDING_ORDER_STATUSES, MAX_HELD_ITEM_QUANTITY, getHeldQuantityLimitMessage, getPendingLimitMessage,
  MAX_ITEM_QUANTITY, MAX_ORDER_ITEMS, MEETUP_PAUSED_MESSAGE, calculateOrderAmounts, formatOrderNo, formatOrderTime, getAllowedShippingMethods, getShippingMethodError, getAvailableOrderActions, getBuyerOrderHint,
  getOrderActionLabel, getPaymentDeadline, isOrderExpired, isValidOrderNo, maskName, maskPhone, needsTransfer, normalizeMobilePhone, parseCartItems,
  parseCheckoutInput, parseExtraShippingFee, parseTrackingNo, parseTransferReport, resolveOrderAction,
  getPaymentMethod, isOwnerTodoOrder, isPaymentOverdue, parseMyshipUrl,
  buildMyshipListingText, getAdminOrderPath, getMyshipLinkDeadline, getOwnerActionLabel, getShippingMethodLabel,
  DIGITAL_SHIPPING_METHOD, isDigitalOrder, isStorePickupShipping,
  MAX_PENDING_ORDERS, MAX_PENDING_MYSHIP_ORDERS, buildCheckoutStatus, toUserHoldStatus,
} from '~/utils/order'
import { SHOP_RULES } from '~/data/shop'
import { buildOrder } from '../fixtures/orders'

const validCheckout = {
  items: [{ listingId: 1, quantity: 1 }],
  shippingMethod: ShippingMethod.SEVEN_ELEVEN,
  receiverName: ' 王小明 ',
  receiverPhone: '0912-345-678',
  cvsStoreId: '123456',
  cvsStoreName: '測試門市',
  meetupNote: '不該帶進去',
  note: '',
  agreeTerms: true,
  expectedTotal: 1060,
}

describe('resolveOrderAction', () => {
  it('買家回報匯款後變成待確認入帳，站長不能代為回報', () => {
    const order = buildOrder()
    expect(resolveOrderAction(order, OrderAction.回報匯款, 'buyer').data).toBe(OrderStatus.待確認入帳)
    expect(resolveOrderAction(order, OrderAction.回報匯款, 'owner').error).toBeDefined()
  })
  it('確認入帳後超商訂單待出貨、面交訂單待面交', () => {
    const paid = buildOrder({ status: OrderStatus.待確認入帳 })
    expect(resolveOrderAction(paid, OrderAction.確認入帳, 'owner').data).toBe(OrderStatus.待出貨)
    expect(resolveOrderAction({ ...paid, shippingMethod: ShippingMethod.面交 }, OrderAction.確認入帳, 'owner').data).toBe(OrderStatus.待面交)
  })
  it('買家只能取消待付款的訂單', () => {
    expect(resolveOrderAction(buildOrder(), OrderAction.買家取消, 'buyer').data).toBe(OrderStatus.已取消)
    expect(resolveOrderAction(buildOrder({ status: OrderStatus.待確認入帳 }), OrderAction.買家取消, 'buyer').error).toBeDefined()
  })
  it('追加運費待補匯時不能出貨', () => {
    const order = buildOrder({ status: OrderStatus.待出貨, extraShippingFee: 60, extraFeePaid: false })
    expect(resolveOrderAction(order, OrderAction.出貨, 'owner').error).toContain('補匯')
    expect(resolveOrderAction({ ...order, extraFeePaid: true }, OrderAction.出貨, 'owner').data).toBe(OrderStatus.已出貨)
  })
  it('面交訂單不能追加運費，同一筆訂單只能追加一次', () => {
    expect(resolveOrderAction(buildOrder({ shippingMethod: ShippingMethod.面交 }), OrderAction.追加運費, 'owner').error).toBeDefined()
    expect(resolveOrderAction(buildOrder({ extraShippingFee: 60 }), OrderAction.追加運費, 'owner').error).toBeDefined()
    expect(resolveOrderAction(buildOrder(), OrderAction.追加運費, 'owner').data).toBe(OrderStatus.待付款)
  })
  it('退款只限已確認入帳、尚未完成的訂單', () => {
    expect(resolveOrderAction(buildOrder({ status: OrderStatus.待出貨 }), OrderAction.退款, 'owner').data).toBe(OrderStatus.已退款)
    expect(resolveOrderAction(buildOrder({ status: OrderStatus.已完成 }), OrderAction.退款, 'owner').error).toBeDefined()
    expect(resolveOrderAction(buildOrder(), OrderAction.退款, 'owner').error).toBeDefined()
  })
  it('只有交貨便／店到店的已出貨訂單能標記已到店，到店後買家可確認收貨、站長可標記完成或退款', () => {
    const shipped = buildOrder({ status: OrderStatus.已出貨 })
    expect(resolveOrderAction(shipped, OrderAction.標記到店, 'owner').data).toBe(OrderStatus.已到店)
    expect(resolveOrderAction({ ...shipped, shippingMethod: ShippingMethod.全家 }, OrderAction.標記到店, 'owner').data).toBe(OrderStatus.已到店)
    expect(resolveOrderAction({ ...shipped, shippingMethod: ShippingMethod.賣貨便 }, OrderAction.標記到店, 'owner').error).toBeDefined()
    expect(resolveOrderAction(shipped, OrderAction.標記到店, 'buyer').error).toBeDefined()
    expect(resolveOrderAction(buildOrder({ status: OrderStatus.待出貨 }), OrderAction.標記到店, 'owner').error).toBeDefined()
    const arrived = buildOrder({ status: OrderStatus.已到店 })
    expect(resolveOrderAction(arrived, OrderAction.標記到店, 'owner').error).toBeDefined()
    expect(resolveOrderAction(arrived, OrderAction.確認收貨, 'buyer').data).toBe(OrderStatus.已完成)
    expect(resolveOrderAction(arrived, OrderAction.標記完成, 'owner').data).toBe(OrderStatus.已完成)
    expect(resolveOrderAction(arrived, OrderAction.退款, 'owner').data).toBe(OrderStatus.已退款)
  })
  it('已出貨與已到店的買家提示依取貨方式說明查詢配送進度與取貨期限', () => {
    expect(getBuyerOrderHint(buildOrder({ status: OrderStatus.已出貨 }))).toContain('寄件單號')
    expect(getBuyerOrderHint(buildOrder({ status: OrderStatus.已出貨, shippingMethod: ShippingMethod.賣貨便 }))).toContain('賣貨便查詢')
    expect(getBuyerOrderHint(buildOrder({ status: OrderStatus.已到店 }))).toContain(`${SHOP_RULES.cvsPickupDays} 天內取貨`)
  })
  it('只有面交訂單能約定面交時間', () => {
    expect(resolveOrderAction(buildOrder({ status: OrderStatus.待面交 }), OrderAction.約定面交, 'owner').error).toBeDefined()
    expect(resolveOrderAction(buildOrder({ status: OrderStatus.待面交, shippingMethod: ShippingMethod.面交 }), OrderAction.約定面交, 'owner').data).toBe(OrderStatus.待面交)
  })
  it('列出目前可執行的動作', () => {
    expect(getAvailableOrderActions(buildOrder(), 'buyer')).toEqual([OrderAction.回報匯款, OrderAction.買家取消])
    expect(getAvailableOrderActions(buildOrder({ status: OrderStatus.已取消 }), 'owner')).toEqual([OrderAction.站長備註])
  })
  it('動作名稱用中文鍵名', () => {
    expect(getOrderActionLabel(OrderAction.確認入帳)).toBe('確認入帳')
  })
})

describe('訂單金額與取貨方式', () => {
  const lines = [{ unitPrice: 600, quantity: 2 }, { unitPrice: 300, quantity: 1 }]
  it('面交免運，超商依商品總額級距整筆收一次', () => {
    expect(calculateOrderAmounts(lines, ShippingMethod.面交, DEFAULT_SHIPPING_FEE_TABLE)).toEqual({ itemsTotal: 1500, shippingFee: 0, discount: 0, creditUsed: 0, pokeBuyAmount: 0, total: 1500 })
    expect(calculateOrderAmounts(lines, ShippingMethod.SEVEN_ELEVEN, DEFAULT_SHIPPING_FEE_TABLE)).toEqual({ itemsTotal: 1500, shippingFee: 70, discount: 0, creditUsed: 0, pokeBuyAmount: 0, total: 1570 })
  })
  it('優惠折抵從總額扣掉，運費級距仍依折抵前的商品總額，折抵不會超過總額', () => {
    expect(calculateOrderAmounts(lines, ShippingMethod.SEVEN_ELEVEN, DEFAULT_SHIPPING_FEE_TABLE, 600)).toEqual({ itemsTotal: 1500, shippingFee: 70, discount: 600, creditUsed: 0, pokeBuyAmount: 0, total: 970 })
    expect(calculateOrderAmounts(lines, ShippingMethod.面交, DEFAULT_SHIPPING_FEE_TABLE, 9999)).toEqual({ itemsTotal: 1500, shippingFee: 0, discount: 1499, creditUsed: 0, pokeBuyAmount: 0, total: 1 })
  })
  it('商品總額扣掉加購少收的金額，運費級距依加購後的商品總額', () => {
    const withAddOn = [{ unitPrice: 600, quantity: 2 }, { unitPrice: 300, quantity: 1, addOnDiscount: 100 }]
    expect(calculateOrderAmounts(withAddOn, ShippingMethod.面交, DEFAULT_SHIPPING_FEE_TABLE)).toEqual({ itemsTotal: 1400, shippingFee: 0, discount: 0, creditUsed: 0, pokeBuyAmount: 0, total: 1400 })
    const expected = calculateOrderAmounts([{ unitPrice: 1400, quantity: 1 }], ShippingMethod.SEVEN_ELEVEN, DEFAULT_SHIPPING_FEE_TABLE)
    expect(calculateOrderAmounts(withAddOn, ShippingMethod.SEVEN_ELEVEN, DEFAULT_SHIPPING_FEE_TABLE)).toEqual(expected)
  })
  it('購物金只折扣掉優惠後的商品金額，不折運費與洞洞樂加購，至少留 1 元', () => {
    expect(calculateOrderAmounts(lines, ShippingMethod.SEVEN_ELEVEN, DEFAULT_SHIPPING_FEE_TABLE, 500, { credit: 200 })).toMatchObject({ discount: 500, creditUsed: 200, total: 870 })
    expect(calculateOrderAmounts(lines, ShippingMethod.SEVEN_ELEVEN, DEFAULT_SHIPPING_FEE_TABLE, 500, { credit: 5000 })).toMatchObject({ creditUsed: 1000, total: 70 })
    expect(calculateOrderAmounts(lines, ShippingMethod.面交, DEFAULT_SHIPPING_FEE_TABLE, 0, { credit: 5000 })).toMatchObject({ creditUsed: 1499, total: 1 })
    expect(calculateOrderAmounts(lines, ShippingMethod.面交, DEFAULT_SHIPPING_FEE_TABLE, 0, { credit: 5000, pokeBuyAmount: 60 })).toMatchObject({ creditUsed: 1500, pokeBuyAmount: 60, total: 60 })
    expect(calculateOrderAmounts(lines, ShippingMethod.面交, DEFAULT_SHIPPING_FEE_TABLE, 0, { credit: -100 })).toMatchObject({ creditUsed: 0, total: 1500 })
  })
  it('洞洞樂加購金額併入應付總額', () => {
    expect(calculateOrderAmounts(lines, ShippingMethod.SEVEN_ELEVEN, DEFAULT_SHIPPING_FEE_TABLE, 0, { pokeBuyAmount: 90 })).toMatchObject({ pokeBuyAmount: 90, total: 1660 })
  })
  it('結帳的優惠券：沒選為 null，id 要是正整數，代碼轉大寫', () => {
    expect(parseCheckoutInput(validCheckout).data?.coupon).toBeNull()
    expect(parseCheckoutInput(validCheckout).data).toMatchObject({ pokeBuyCount: 0, useCredit: false })
    expect(parseCheckoutInput({ ...validCheckout, pokeBuyCount: 2, useCredit: true }).data).toMatchObject({ pokeBuyCount: 2, useCredit: true })
    expect(parseCheckoutInput({ ...validCheckout, pokeBuyCount: 21 }).error).toBe('洞洞樂加購次數不正確，請重新選擇')
    expect(parseCheckoutInput({ ...validCheckout, pokeBuyCount: 1.5 }).error).toBe('洞洞樂加購次數不正確，請重新選擇')
    expect(parseCheckoutInput({ ...validCheckout, useCredit: 'yes' }).data?.useCredit).toBe(false)
    expect(parseCheckoutInput({ ...validCheckout, coupon: { id: 3, code: ' spring-2027 ' } }).data?.coupon).toEqual({ id: 3, code: 'SPRING-2027' })
    expect(parseCheckoutInput({ ...validCheckout, coupon: { id: 3 } }).data?.coupon).toEqual({ id: 3, code: null })
    expect(parseCheckoutInput({ ...validCheckout, coupon: { id: 'x' } }).error).toBeDefined()
  })
  it('有僅限面交的商品時只能選面交', () => {
    expect(getAllowedShippingMethods([{ meetupOnly: false }, { meetupOnly: true }], ALL_SHIPPING_METHODS)).toEqual([ShippingMethod.面交])
    expect(getAllowedShippingMethods([{ meetupOnly: false }], ALL_SHIPPING_METHODS)).toEqual(ALL_SHIPPING_METHODS)
  })
  it('只能選站長啟用的取貨方式，面交關閉時僅限面交的商品沒有可選的方式', () => {
    const withoutMeetup = [ShippingMethod.SEVEN_ELEVEN, ShippingMethod.賣貨便]
    expect(getAllowedShippingMethods([{ meetupOnly: false }], withoutMeetup)).toEqual(withoutMeetup)
    expect(getAllowedShippingMethods([{ meetupOnly: true }], withoutMeetup)).toEqual([])
  })
  it('getShippingMethodError：不能選時說明原因', () => {
    const enabled = [ShippingMethod.面交, ShippingMethod.SEVEN_ELEVEN]
    expect(getShippingMethodError([{ meetupOnly: false }], ShippingMethod.SEVEN_ELEVEN, enabled)).toBeNull()
    expect(getShippingMethodError([{ meetupOnly: false }], ShippingMethod.全家, enabled)).toContain('全家店到店目前暫停服務')
    expect(getShippingMethodError([{ meetupOnly: true }], ShippingMethod.SEVEN_ELEVEN, enabled)).toContain('只能選擇面交')
    expect(getShippingMethodError([{ meetupOnly: true }], ShippingMethod.面交, [ShippingMethod.SEVEN_ELEVEN])).toBe(MEETUP_PAUSED_MESSAGE)
  })
})

describe('匯款期限', () => {
  it('下單後 24 小時到期，只有待付款會逾期', () => {
    const deadline = getPaymentDeadline(new Date('2026-12-26T00:00:00Z'))
    expect(deadline.toISOString()).toBe('2026-12-27T00:00:00.000Z')
    const now = new Date('2026-12-27T00:00:01Z')
    expect(isOrderExpired(buildOrder({ expiresAt: deadline.toISOString() }), now)).toBe(true)
    expect(isOrderExpired(buildOrder({ status: OrderStatus.待確認入帳, expiresAt: deadline.toISOString() }), now)).toBe(false)
    expect(isOrderExpired(buildOrder({ expiresAt: deadline.toISOString() }), new Date('2026-12-26T12:00:00Z'))).toBe(false)
  })
  it('待付款或待補運費時才顯示收款帳號', () => {
    expect(needsTransfer(buildOrder())).toBe(true)
    expect(needsTransfer(buildOrder({ status: OrderStatus.待出貨 }))).toBe(false)
    expect(needsTransfer(buildOrder({ status: OrderStatus.待出貨, extraFeePaid: false }))).toBe(true)
  })
})

describe('parseCheckoutInput', () => {
  it('超商訂單整理姓名與手機，不帶面交說明', () => {
    const result = parseCheckoutInput(validCheckout)
    expect(result.error).toBeUndefined()
    expect(result.data).toMatchObject({ receiverName: '王小明', receiverPhone: '0912345678', cvsStoreId: '123456', meetupNote: null, note: null })
  })
  it('面交訂單必填希望的區域時段，不帶門市', () => {
    const meetup = { ...validCheckout, shippingMethod: ShippingMethod.面交, meetupNote: '' }
    expect(parseCheckoutInput(meetup).error).toContain('面交')
    const result = parseCheckoutInput({ ...meetup, meetupNote: '台中火車站' })
    expect(result.data).toMatchObject({ meetupNote: '台中火車站', cvsStoreId: null, cvsStoreName: null })
  })
  it('擋下不合法的欄位', () => {
    expect(parseCheckoutInput({ ...validCheckout, receiverPhone: '02-12345678' }).error).toContain('手機')
    expect(parseCheckoutInput({ ...validCheckout, cvsStoreId: 'abc' }).error).toContain('店號')
    expect(parseCheckoutInput({ ...validCheckout, agreeTerms: false }).error).toContain('同意')
    expect(parseCheckoutInput({ ...validCheckout, shippingMethod: '宅配' }).error).toContain('取貨方式')
    expect(parseCheckoutInput({ ...validCheckout, receiverName: '王\u0000明' }).error).toContain('不允許')
    expect(parseCheckoutInput({ ...validCheckout, expectedTotal: -1 }).error).toBeDefined()
  })
  it('商品清單檢查數量、重複與種類上限', () => {
    expect(parseCartItems([]).error).toBeDefined()
    expect(parseCartItems([{ listingId: 1, quantity: 0 }]).error).toBeDefined()
    expect(parseCartItems([{ listingId: 1, quantity: MAX_ITEM_QUANTITY + 1 }]).error).toBeDefined()
    expect(parseCartItems([{ listingId: 1, quantity: 1 }, { listingId: 1, quantity: 2 }]).error).toContain('重複')
    expect(parseCartItems(Array.from({ length: MAX_ORDER_ITEMS + 1 }, (_, index) => ({ listingId: index + 1, quantity: 1 }))).error).toBeDefined()
  })
})

describe('訂單動作的輸入檢查', () => {
  const now = new Date('2026-12-26T12:00:00Z')
  it('匯款回報要 5 位數字與不晚於現在的時間', () => {
    expect(parseTransferReport({ transferLast5: '12345', transferAt: '2026-12-26T10:00:00Z' }, now).data?.last5).toBe('12345')
    expect(parseTransferReport({ transferLast5: '1234', transferAt: '2026-12-26T10:00:00Z' }, now).error).toBeDefined()
    expect(parseTransferReport({ transferLast5: '12345', transferAt: '2026-12-27T10:00:00Z' }, now).error).toContain('晚於')
  })
  it('寄件單號可多個、以逗號分隔', () => {
    expect(parseTrackingNo('F12345678，F87654321').data).toBe('F12345678, F87654321')
    expect(parseTrackingNo('<script>').error).toBeDefined()
    expect(parseTrackingNo('').error).toBeDefined()
  })
  it('追加運費限正整數與上限', () => {
    expect(parseExtraShippingFee('60').data).toBe(60)
    expect(parseExtraShippingFee(0).error).toBeDefined()
    expect(parseExtraShippingFee(1.5).error).toBeDefined()
  })
  it('手機只接受台灣手機號碼', () => {
    expect(normalizeMobilePhone('0912 345 678')).toBe('0912345678')
    expect(normalizeMobilePhone('+886912345678')).toBeNull()
  })
})

describe('訂單編號與個資遮罩', () => {
  it('訂單編號為日期加 8 碼隨機碼', () => {
    const orderNo = formatOrderNo(new Date(2026, 11, 26), new Uint8Array([0, 1, 2, 3, 4, 5, 6, 31]))
    expect(orderNo).toBe('261226-ABCDEFG9')
    expect(isValidOrderNo(orderNo)).toBe(true)
    expect(isValidOrderNo('261226-abcdefgh')).toBe(false)
    expect(isValidOrderNo('../261226-ABCDEFGH')).toBe(false)
  })
  it('姓名與手機遮罩', () => {
    expect(maskName('王小明')).toBe('王＊明')
    expect(maskName('王明')).toBe('王＊')
    expect(maskPhone('0912345678')).toBe('0912***678')
  })
})

describe('getBuyerOrderHint', () => {
  it('依狀態與待補運費提示買家', () => {
    expect(getBuyerOrderHint(buildOrder())).toContain('回報匯款')
    expect(getBuyerOrderHint(buildOrder({ status: OrderStatus.待出貨, extraFeePaid: false }))).toContain('補匯')
    expect(getBuyerOrderHint(buildOrder({ status: OrderStatus.待面交, shippingMethod: ShippingMethod.面交 }))).toContain('面交')
  })
})

describe('formatOrderTime', () => {
  afterEach(() => { vi.restoreAllMocks() })

  it('以台灣時間顯示到分鐘', () => {
    expect(formatOrderTime('2026-12-26T04:00:00Z')).toBe('2026/12/26 12:00')
    expect(formatOrderTime(null)).toBe('')
  })
  it('執行環境輸出不換行空白等特殊空白時，統一換成一般空白', () => {
    vi.spyOn(Date.prototype, 'toLocaleString').mockReturnValue('2026/12/26\u202F12:00')
    expect(formatOrderTime('2026-12-26T04:00:00Z')).toBe('2026/12/26 12:00')
    vi.spyOn(Date.prototype, 'toLocaleString').mockReturnValue('2026/12/26\u00A012:00')
    expect(formatOrderTime('2026-12-26T04:00:00Z')).toBe('2026/12/26 12:00')
  })
})

describe('7-11 賣貨便訂單', () => {
  const myship = (overrides = {}) => buildOrder({
    shippingMethod: ShippingMethod.賣貨便, paymentMethod: PaymentMethod.賣貨便, cvsStoreId: null, cvsStoreName: null, expiresAt: null, ...overrides,
  })
  const url = 'https://myship.7-11.com.tw/general/detail/GM2612261234567'

  it('付款方式由取貨方式決定', () => {
    expect(getPaymentMethod(ShippingMethod.賣貨便)).toBe(PaymentMethod.賣貨便)
    expect(getPaymentMethod(ShippingMethod.全家)).toBe(PaymentMethod.匯款)
    expect(getPaymentMethod(ShippingMethod.面交)).toBe(PaymentMethod.匯款)
  })

  it('結帳不用填門市與面交說明', () => {
    const result = parseCheckoutInput({ ...validCheckout, shippingMethod: ShippingMethod.賣貨便, cvsStoreId: '', cvsStoreName: '', meetupNote: '' })
    expect(result.error).toBeUndefined()
    expect(result.data).toMatchObject({ cvsStoreId: null, cvsStoreName: null, meetupNote: null })
  })

  it('買家不能回報匯款，站長要先提供賣場連結才能確認付款', () => {
    expect(resolveOrderAction(myship(), OrderAction.回報匯款, 'buyer').error).toBeDefined()
    expect(resolveOrderAction(myship(), OrderAction.確認入帳, 'owner').error).toContain('賣場連結')
    expect(resolveOrderAction(myship(), OrderAction.提供賣場連結, 'owner').data).toBe(OrderStatus.待付款)
    expect(resolveOrderAction(myship({ myshipUrl: url }), OrderAction.確認入帳, 'owner').data).toBe(OrderStatus.待出貨)
    expect(getAvailableOrderActions(myship(), 'buyer')).toEqual([OrderAction.買家取消])
    //提供賣場連結後買家可能已在賣貨便付款，不能自己取消
    expect(getAvailableOrderActions(myship({ myshipUrl: url }), 'buyer')).toEqual([])
    expect(resolveOrderAction(myship({ myshipUrl: url }), OrderAction.買家取消, 'buyer').error).toContain('聯絡賣家')
  })

  it('匯款訂單仍要買家回報後才能確認入帳，也不能提供賣場連結', () => {
    expect(resolveOrderAction(buildOrder(), OrderAction.確認入帳, 'owner').error).toBe('買家尚未回報匯款')
    expect(resolveOrderAction(buildOrder({ status: OrderStatus.待確認入帳 }), OrderAction.確認入帳, 'owner').data).toBe(OrderStatus.待出貨)
    expect(resolveOrderAction(buildOrder(), OrderAction.提供賣場連結, 'owner').error).toBeDefined()
  })

  it('不能追加運費、不顯示收款帳號', () => {
    expect(resolveOrderAction(myship(), OrderAction.追加運費, 'owner').error).toContain('賣貨便')
    expect(needsTransfer(myship())).toBe(false)
  })

  it('待付款的賣貨便訂單算站長待處理', () => {
    expect(isOwnerTodoOrder(myship())).toBe(true)
    expect(isOwnerTodoOrder(buildOrder())).toBe(false)
    expect(isOwnerTodoOrder(buildOrder({ status: OrderStatus.待確認入帳 }))).toBe(true)
  })

  it('付款期限過了也不自動取消（只標示逾期），匯款訂單照常自動取消', () => {
    const past = '2026-01-01T00:00:00.000Z'
    expect(isOrderExpired(myship({ myshipUrl: url, expiresAt: past, paymentMethod: PaymentMethod.賣貨便 }))).toBe(false)
    expect(isPaymentOverdue(myship({ myshipUrl: url, expiresAt: past }))).toBe(true)
    expect(isOrderExpired(buildOrder({ expiresAt: past }))).toBe(true)
  })

  it('逾時沒提供賣場連結就自動取消（買家一定還沒付款）', () => {
    const past = '2026-01-01T00:00:00.000Z'
    expect(isOrderExpired(myship({ expiresAt: past }))).toBe(true)
    expect(isOrderExpired(myship({ expiresAt: '2999-01-01T00:00:00.000Z' }))).toBe(false)
    const from = new Date('2026-12-26T00:00:00.000Z')
    expect(getMyshipLinkDeadline(from).getTime() - from.getTime()).toBe(SHOP_RULES.myshipLinkHours * 60 * 60 * 1000)
  })

  it('站長按鈕的確認入帳改叫確認付款', () => {
    expect(getOwnerActionLabel(myship(), OrderAction.確認入帳)).toBe('確認付款')
    expect(getOwnerActionLabel(buildOrder(), OrderAction.確認入帳)).toBe('確認入帳')
    expect(getOwnerActionLabel(myship(), OrderAction.出貨)).toBe(getOrderActionLabel(OrderAction.出貨))
  })

  it('開賣場資料列出商品、金額與訂單編號', () => {
    const order = myship({ discount: 50 })
    const text = buildMyshipListingText(order)
    expect(text).toContain(order.orderNo)
    expect(text).toContain(order.items[0].title)
    expect(text).toContain(`應付總額：NT$ ${order.total.toLocaleString('en-US')}`)
    expect(text).toContain('優惠折抵')
    expect(buildMyshipListingText(myship({ discount: 0 }))).not.toContain('優惠折抵')
    const withCredit = buildMyshipListingText(myship({ creditUsed: 100, pokeBuyCount: 2, pokeBuyAmount: 60 }))
    expect(withCredit).toContain('購物金折抵：-NT$ 100')
    expect(withCredit).toContain('洞洞樂加購 ×2：NT$ 60')
  })

  it('取貨方式名稱共用', () => {
    expect(getShippingMethodLabel(ShippingMethod.賣貨便)).toBe('7-11 賣貨便')
    expect(getShippingMethodLabel(ShippingMethod.面交)).toContain(SHOP_RULES.meetupCity)
  })

  it('出貨時寄件編號可留空', () => {
    expect(parseTrackingNo('', { optional: true })).toEqual({ data: null })
    expect(parseTrackingNo('<x>', { optional: true }).error).toBeDefined()
  })

  it('買家說明依有沒有賣場連結而不同', () => {
    expect(getBuyerOrderHint(myship())).toContain('開立賣貨便賣場')
    expect(getBuyerOrderHint(myship({ myshipUrl: url }))).toContain('線上付款')
  })

  it('賣場連結只接受 https 的賣貨便網域', () => {
    expect(parseMyshipUrl(` ${url} `).data).toBe(url)
    expect(parseMyshipUrl('').error).toBeDefined()
    expect(parseMyshipUrl('http://myship.7-11.com.tw/x').error).toBeDefined()
    expect(parseMyshipUrl('https://myship.7-11.com.tw.evil.com/x').error).toBeDefined()
    expect(parseMyshipUrl('https://evil.com/?u=https://myship.7-11.com.tw').error).toBeDefined()
    expect(parseMyshipUrl('https://user:pw@myship.7-11.com.tw/x').error).toBeDefined()
    expect(parseMyshipUrl('https://myship.7-11.com.tw:8443/x').error).toBeDefined()
    expect(parseMyshipUrl('javascript:alert(1)').error).toBeDefined()
    expect(parseMyshipUrl(`https://myship.7-11.com.tw/${'a'.repeat(300)}`).error).toBeDefined()
  })

  it('運費用賣貨便的固定運費', () => {
    expect(calculateOrderAmounts([{ unitPrice: 5000, quantity: 1 }], ShippingMethod.賣貨便, DEFAULT_SHIPPING_FEE_TABLE).shippingFee).toBe(DEFAULT_SHIPPING_FEE_TABLE[ShippingMethod.賣貨便])
  })
})

describe('尚未確認付款的訂單上限', () => {
  it('待確認入帳也算佔住商品，避免假回報匯款繞過上限', () => {
    expect(HOLDING_ORDER_STATUSES).toEqual(expect.arrayContaining([OrderStatus.待付款, OrderStatus.待確認入帳]))
    expect(HOLDING_ORDER_STATUSES).not.toContain(OrderStatus.待出貨)
  })

  it('合計件數不超過上限時不擋', () => {
    expect(getHeldQuantityLimitMessage(0, MAX_HELD_ITEM_QUANTITY)).toBeNull()
    expect(getHeldQuantityLimitMessage(MAX_HELD_ITEM_QUANTITY - 1, 1)).toBeNull()
  })

  it('超過時說明原因與還能買幾件', () => {
    const message = getHeldQuantityLimitMessage(3, MAX_HELD_ITEM_QUANTITY)
    expect(message).toContain('未付款而佔住')
    expect(message).toContain('已有 3 件')
    expect(message).toContain(`最多還能買 ${MAX_HELD_ITEM_QUANTITY - 3} 件`)
  })

  it('額度用完時引導完成付款或等賣家確認入帳', () => {
    const message = getHeldQuantityLimitMessage(MAX_HELD_ITEM_QUANTITY, 1)
    expect(message).toContain('等賣家確認入帳')
    expect(message).not.toContain('最多還能買')
  })

  it('筆數上限的說明也帶出原因', () => {
    expect(getPendingLimitMessage()).toContain('未付款而佔住')
    expect(getPendingLimitMessage()).toContain('待確認入帳')
  })
})

describe('getAdminOrderPath', () => {
  it('站長訂單管理用訂單編號搜尋全部分頁', () => {
    expect(getAdminOrderPath('261226-ABC')).toBe(`/User/MyModel/Orders?tab=${encodeURIComponent('全部')}&q=261226-ABC`)
  })
})

describe('數位套件訂單', () => {
  const digital = (status: OrderStatus) => buildOrder({ shippingMethod: DIGITAL_SHIPPING_METHOD as ShippingMethod, status })
  it('確認入帳後直接完成，不能追加運費、出貨或退款', () => {
    expect(isDigitalOrder(digital(OrderStatus.待付款))).toBe(true)
    expect(isDigitalOrder(buildOrder())).toBe(false)
    expect(resolveOrderAction(digital(OrderStatus.待確認入帳), OrderAction.確認入帳, 'owner')).toEqual({ data: OrderStatus.已完成 })
    expect(resolveOrderAction(digital(OrderStatus.待付款), OrderAction.追加運費, 'owner').error).toContain('沒有運費')
    expect(getAvailableOrderActions(digital(OrderStatus.已完成), 'owner')).toEqual([OrderAction.站長備註])
    expect(getAvailableOrderActions(digital(OrderStatus.待付款), 'buyer')).toEqual([OrderAction.回報匯款, OrderAction.買家取消])
  })
  it('取貨方式名稱與狀態說明', () => {
    expect(getShippingMethodLabel(DIGITAL_SHIPPING_METHOD)).toContain('數位套件')
    expect(isStorePickupShipping(DIGITAL_SHIPPING_METHOD)).toBe(false)
    expect(getBuyerOrderHint(digital(OrderStatus.已完成))).toContain('我的禮物')
    expect(getBuyerOrderHint(digital(OrderStatus.待付款))).toContain('派發')
  })
})

describe('結帳狀態', () => {
  it('toUserHoldStatus：沒有訂單時件數合計是 null，當作 0', () => {
    expect(toUserHoldStatus(0, 0, null)).toEqual({ pendingOrders: 0, pendingMyshipOrders: 0, heldQuantity: 0 })
    expect(toUserHoldStatus(2, 1, 4)).toEqual({ pendingOrders: 2, pendingMyshipOrders: 1, heldQuantity: 4 })
  })

  it('buildCheckoutStatus：收款帳號只帶布林值，並附上各項上限', () => {
    const status = buildCheckoutStatus(true, toUserHoldStatus(1, 0, 3))
    expect(status).toEqual({
      paymentReady: true,
      pendingOrders: 1,
      pendingMyshipOrders: 0,
      heldQuantity: 3,
      maxPendingOrders: MAX_PENDING_ORDERS,
      maxHeldQuantity: MAX_HELD_ITEM_QUANTITY,
      maxPendingMyshipOrders: MAX_PENDING_MYSHIP_ORDERS,
    })
    expect(Object.keys(buildCheckoutStatus(false, toUserHoldStatus(0, 0, 0)))).not.toContain('accountNo')
  })
})
