import { describe, expect, it } from 'vitest'
import { OrderStatus } from '~/types/order'
import { buildOrderMail, buildPaymentInfoChangedMail, OrderMailEvent } from '~/utils/orderMail'
import { DIGITAL_SHIPPING_METHOD, formatOrderTime, getMapSearchUrl } from '~/utils/order'
import { KIT_NO_REFUND_NOTICE } from '~/utils/kitShop'
import { CVS_TRACKING_LINKS, SHOP_RULES, ShippingMethod } from '~/data/shop'
import { buildOrder } from '../fixtures/orders'

const paymentInfo = { bankCode: '822', bankName: '中國信託', accountNo: '123456789012', accountName: '王大明' }

describe('buildOrderMail', () => {
  it('下單通知附上匯款資訊、商品與取貨方式', () => {
    const { subject, text } = buildOrderMail(OrderMailEvent.下單, buildOrder(), { orderUrl: 'https://example.com/shop/order/261226-ABCDEFGH', paymentInfo })
    expect(subject).toContain('261226-ABCDEFGH')
    expect(text).toContain('123456789012')
    expect(text).toContain('虎式戰車 × 1')
    expect(text).toContain('應付總額：NT$ 1,060')
    expect(text).toContain('測試門市')
  })
  it('有使用優惠券時列出折抵金額與券名，沒用時不列', () => {
    const order = buildOrder({ couponTitle: '新年折百', discount: 100, total: 960 })
    const { text } = buildOrderMail(OrderMailEvent.下單, order, { orderUrl: '', paymentInfo })
    expect(text).toContain('優惠折抵（新年折百）：-NT$ 100')
    expect(text).toContain('應付總額：NT$ 960')
    expect(buildOrderMail(OrderMailEvent.下單, buildOrder(), { orderUrl: '', paymentInfo }).text).not.toContain('優惠折抵')
  })
  it('沒設定收款帳號時提示到訂單頁查看', () => {
    const { text } = buildOrderMail(OrderMailEvent.下單, buildOrder(), { orderUrl: 'https://example.com', paymentInfo: null })
    expect(text).toContain('尚未設定收款帳號')
  })
  it('主旨與商品名稱去掉換行，避免標頭注入', () => {
    const order = buildOrder({ orderNo: '261226-ABCDEFGH\r\nBcc: evil@example.com' })
    const { subject } = buildOrderMail(OrderMailEvent.確認入帳, order, { orderUrl: '' })
    expect(subject).not.toMatch(/[\r\n]/)
  })
  it('確認入帳有送洞洞樂次數時附上次數與網址，沒送就不提', () => {
    const withChances = buildOrderMail(OrderMailEvent.確認入帳, buildOrder(), { orderUrl: '', pokeChances: 3, pokeUrl: 'https://example.com/poke' }).text
    expect(withChances).toContain('3 次洞洞樂機會')
    expect(withChances).toContain('https://example.com/poke')
    expect(buildOrderMail(OrderMailEvent.確認入帳, buildOrder(), { orderUrl: '', pokeChances: 0 }).text).not.toContain('洞洞樂')
  })
  it('模幣折抵列在金額裡；確認入帳、出貨、到店的信提醒完成後回饋的模幣', () => {
    const order = buildOrder({ coinUsed: 50, coinReward: 12, couponCoinReward: 30 })
    expect(buildOrderMail(OrderMailEvent.下單, order, { orderUrl: '', paymentInfo }).text).toContain('模幣折抵（50 模幣）：-NT$ 50')
    expect(buildOrderMail(OrderMailEvent.確認入帳, order, { orderUrl: '' }).text).toContain('訂單完成（確認收貨）後會回饋 42 模幣')
    expect(buildOrderMail(OrderMailEvent.已到店, order, { orderUrl: '' }).text).toContain('回饋 42 模幣')
    expect(buildOrderMail(OrderMailEvent.確認入帳, buildOrder(), { orderUrl: '' }).text).not.toContain('模幣')
    expect(buildOrderMail(OrderMailEvent.確認入帳, buildOrder({ coinReward: 12, shippingMethod: ShippingMethod.面交 }), { orderUrl: '' }).text).toContain('面交完成後會回饋 12 模幣')
  })
  it('已付款後追加運費只要求補匯追加的金額', () => {
    const order = buildOrder({ status: OrderStatus.待出貨, extraShippingFee: 60, extraFeeNote: '需分 2 箱', extraFeePaid: false, total: 1120 })
    const { text } = buildOrderMail(OrderMailEvent.追加運費, order, { orderUrl: '', paymentInfo })
    expect(text).toContain('需分 2 箱')
    expect(text).toContain('應匯金額：NT$ 60')
  })
  it('主旨開頭用網站簡稱，沒給用預設簡稱', () => {
    expect(buildOrderMail(OrderMailEvent.下單, buildOrder(), { orderUrl: '', paymentInfo }).subject).toMatch(/^【模時間】/)
    expect(buildOrderMail(OrderMailEvent.下單, buildOrder(), { orderUrl: '', paymentInfo, brand: '新站' }).subject).toMatch(/^【新站】/)
    expect(buildOrderMail(OrderMailEvent.站長新訂單, buildOrder(), { orderUrl: '', brand: '新站' }).subject).toMatch(/^【新站站長】/)
  })
  it('站長信附上買家 Email（直接回覆就寄給買家），買家的信不附', () => {
    const order = buildOrder({ receiverEmail: 'buyer@example.com' })
    expect(buildOrderMail(OrderMailEvent.站長新訂單, order, { orderUrl: '' }).text).toContain('買家 Email：buyer@example.com')
    expect(buildOrderMail(OrderMailEvent.下單, order, { orderUrl: '', paymentInfo }).text).not.toContain('buyer@example.com')
    expect(buildOrderMail(OrderMailEvent.站長新訂單, buildOrder({ receiverEmail: '' }), { orderUrl: '' }).text).not.toContain('買家 Email')
  })
})

describe('收款帳號變更通知', () => {
  const newInfo = { bankCode: '808', bankName: '玉山商業銀行', accountNo: '9876543210123', accountName: '王大明' }

  it('買家收到新帳號與待匯金額，並提醒以訂單頁為準', () => {
    const { subject, text } = buildOrderMail(OrderMailEvent.收款帳號更新, buildOrder(), { orderUrl: 'https://example.com/shop/order/1', paymentInfo: newInfo })
    expect(subject).toContain('收款帳號已更新')
    expect(text).toContain('9876543210123')
    expect(text).toContain('應匯金額：NT$ 1,060')
    expect(text).toContain('以訂單頁顯示的為準')
  })
  it('已付款後追加運費的訂單只要求補匯追加的金額', () => {
    const order = buildOrder({ status: OrderStatus.待出貨, extraShippingFee: 60, extraFeePaid: false, total: 1120 })
    const { text } = buildOrderMail(OrderMailEvent.收款帳號更新, order, { orderUrl: '', paymentInfo: newInfo })
    expect(text).toContain('應匯金額：NT$ 60')
  })
  it('站長通知信只寫帳號末四碼，不寫完整帳號', () => {
    const changedAt = new Date('2026-12-26T04:00:00Z')
    const { text } = buildPaymentInfoChangedMail(paymentInfo, newInfo, { changedAt, notifiedOrders: 2, settingUrl: 'https://example.com/User/MyModel/Shop' })
    expect(text).toContain('末四碼 9012')
    expect(text).toContain('末四碼 0123')
    expect(text).not.toContain('9876543210123')
    expect(text).not.toContain('123456789012')
    expect(text).toContain('2 筆待匯款訂單')
    //時間格式交給 formatOrderTime（不同 Node 版本的 ICU 在日期與時間之間的空白字元不同），不寫死字串
    expect(text).toContain(formatOrderTime(changedAt))
  })
  it('清除設定時修改後顯示未設定', () => {
    const empty = { bankCode: '', bankName: '', accountNo: '', accountName: '' }
    const { text } = buildPaymentInfoChangedMail(paymentInfo, empty, { changedAt: new Date(), notifiedOrders: 0, settingUrl: '' })
    expect(text).toContain('修改後：（未設定）')
    expect(text).not.toContain('待匯款訂單')
  })
})

describe('約定面交通知', () => {
  const meetupOrder = () => buildOrder({ shippingMethod: ShippingMethod.面交, meetupNote: '都可以', meetupDate: '2026-12-26T12:00:00.000Z', meetupPlace: '台中車站前站 7-11' })
  it('附上約定的時間、地點與地圖連結', () => {
    const order = meetupOrder()
    const { subject, text } = buildOrderMail(OrderMailEvent.約定面交, order, { orderUrl: '' })
    expect(subject).toContain('面交時間地點已約定')
    expect(text).toContain(`約定時間：${formatOrderTime(order.meetupDate)}`)
    expect(text).toContain('約定地點：台中車站前站 7-11')
    expect(text).toContain(`地圖：${getMapSearchUrl('台中車站前站 7-11')}`)
  })
  it('修改後主旨標示已更新並提醒以這封為準', () => {
    const { subject, text } = buildOrderMail(OrderMailEvent.面交已更新, meetupOrder(), { orderUrl: '' })
    expect(subject).toContain('面交時間地點已更新')
    expect(text).toContain('請以這封信為準')
    expect(text).toContain('約定地點：台中車站前站 7-11')
  })
})

describe('getMapSearchUrl', () => {
  it('地點文字經編碼放進固定的 Google 地圖搜尋網址', () => {
    expect(getMapSearchUrl(' 台中車站&x=1 ')).toBe(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('台中車站&x=1')}`)
  })
})

describe('超商貨態通知', () => {
  const context = { orderUrl: 'https://example.com/shop/order/261226-ABCDEFGH', paymentInfo }

  it('交貨便／店到店出貨通知附上對應的官方貨態查詢網址，賣貨便不附', () => {
    const shipped = (shippingMethod: ShippingMethod) => buildOrderMail(OrderMailEvent.已出貨, buildOrder({ shippingMethod, trackingNo: 'A1234567' }), context).text
    expect(shipped(ShippingMethod.SEVEN_ELEVEN)).toContain(CVS_TRACKING_LINKS[ShippingMethod.SEVEN_ELEVEN].url)
    expect(shipped(ShippingMethod.全家)).toContain(CVS_TRACKING_LINKS[ShippingMethod.全家].url)
    expect(shipped(ShippingMethod.賣貨便)).not.toContain('https://eservice')
  })
  it('已到店通知提醒取貨期限並附門市與寄件單號', () => {
    const { subject, text } = buildOrderMail(OrderMailEvent.已到店, buildOrder({ status: OrderStatus.已到店, trackingNo: 'A1234567' }), context)
    expect(subject).toContain('已到店')
    expect(text).toContain(`${SHOP_RULES.cvsPickupDays} 天內`)
    expect(text).toContain('A1234567')
    expect(text).toContain('測試門市')
  })
})

describe('賣貨便通知', () => {
  const myship = (overrides = {}) => buildOrder({ shippingMethod: ShippingMethod.賣貨便, cvsStoreId: null, cvsStoreName: null, expiresAt: null, ...overrides })
  const context = { orderUrl: 'https://example.com/shop/order/261226-ABCDEFGH', paymentInfo }

  it('下單通知不附收款帳號，說明會寄賣場連結', () => {
    const { subject, text } = buildOrderMail(OrderMailEvent.下單, myship(), context)
    expect(subject).toContain('賣貨便')
    expect(text).not.toContain('123456789012')
    expect(text).toContain('不接受取貨付款')
  })
  it('賣場連結通知附上連結、期限與網域提醒', () => {
    const url = 'https://myship.7-11.com.tw/general/detail/GM1'
    const { text } = buildOrderMail(OrderMailEvent.賣貨便連結, myship({ myshipUrl: url, expiresAt: '2026-12-27T00:00:00.000Z' }), context)
    expect(text).toContain(url)
    expect(text).toContain(formatOrderTime('2026-12-27T00:00:00.000Z'))
    expect(text).toContain('https://myship.7-11.com.tw/ 開頭')
  })
  it('沒有寄件編號時出貨通知改說明在賣貨便查詢', () => {
    expect(buildOrderMail(OrderMailEvent.已出貨, myship(), context).text).toContain('賣貨便查詢')
  })
  it('下單通知附上開賣場期限，逾時取消改說明是賣家未開賣場', () => {
    const expiresAt = '2026-12-28T00:00:00.000Z'
    expect(buildOrderMail(OrderMailEvent.下單, myship({ expiresAt }), context).text).toContain(formatOrderTime(expiresAt))
    expect(buildOrderMail(OrderMailEvent.逾期取消, myship({ status: OrderStatus.已取消 }), context).text).toContain('賣家未能在期限內')
  })
})

describe('取消通知信的優惠券退回說明', () => {
  it('用過優惠券的訂單取消或逾期時告訴買家優惠券已退回', () => {
    const order = buildOrder({ status: OrderStatus.已取消, couponTitle: '新年折百', discount: 100 })
    expect(buildOrderMail(OrderMailEvent.已取消, order, { orderUrl: '' }).text).toContain('優惠券「新年折百」已退回')
    expect(buildOrderMail(OrderMailEvent.逾期取消, order, { orderUrl: '' }).text).toContain('已退回')
  })

  it('沒用優惠券就不提', () => {
    const order = buildOrder({ status: OrderStatus.已取消 })
    expect(buildOrderMail(OrderMailEvent.已取消, order, { orderUrl: '' }).text).not.toContain('優惠券')
  })
})

describe('數位套件訂單通知', () => {
  const digital = buildOrder({ shippingMethod: DIGITAL_SHIPPING_METHOD as ShippingMethod, receiverName: '', receiverPhone: '', shippingFee: 0, total: 199, itemsTotal: 199 })
  it('下單信沒有運費與收件資料，說明派發方式與不可退款', () => {
    const { text } = buildOrderMail(OrderMailEvent.下單, digital, { orderUrl: '', paymentInfo })
    expect(text.startsWith('您好：')).toBe(true)
    expect(text).not.toContain('運費')
    expect(text).toContain('派發到您的帳號')
    expect(text).toContain(KIT_NO_REFUND_NOTICE)
  })
  it('站長新訂單標示數位套件，沒有暱稱時不列買家', () => {
    const { subject, text } = buildOrderMail(OrderMailEvent.站長新訂單, digital, { orderUrl: '' })
    expect(subject).toContain('數位套件')
    expect(text).not.toContain('買家：')
  })
})
