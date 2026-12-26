import { describe, expect, it } from 'vitest'
import { OrderStatus } from '~/types/order'
import { buildOrderMail, OrderMailEvent } from '~/utils/orderMail'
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
  it('沒設定收款帳號時提示到訂單頁查看', () => {
    const { text } = buildOrderMail(OrderMailEvent.下單, buildOrder(), { orderUrl: 'https://example.com', paymentInfo: null })
    expect(text).toContain('尚未設定收款帳號')
  })
  it('主旨與商品名稱去掉換行，避免標頭注入', () => {
    const order = buildOrder({ orderNo: '261226-ABCDEFGH\r\nBcc: evil@example.com' })
    const { subject } = buildOrderMail(OrderMailEvent.確認入帳, order, { orderUrl: '' })
    expect(subject).not.toMatch(/[\r\n]/)
  })
  it('已付款後追加運費只要求補匯追加的金額', () => {
    const order = buildOrder({ status: OrderStatus.待出貨, extraShippingFee: 60, extraFeeNote: '需分 2 箱', extraFeePaid: false, total: 1120 })
    const { text } = buildOrderMail(OrderMailEvent.追加運費, order, { orderUrl: '', paymentInfo })
    expect(text).toContain('需分 2 箱')
    expect(text).toContain('應匯金額：NT$ 60')
  })
})
