import { describe, expect, it } from 'vitest'
import { ShippingMethod } from '~/data/shop'
import { OrderStatus, PaymentMethod } from '~/types/order'
import { getOrderTimeline } from '~/utils/orderTimeline'
import { DIGITAL_SHIPPING_METHOD } from '~/utils/order'
import { buildOrder } from '../fixtures/orders'

const keys = (steps: ReturnType<typeof getOrderTimeline>) => steps.map(step => step.key)

describe('getOrderTimeline', () => {
  it('交貨便／店到店：下單 → 回報匯款 → 確認入帳 → 出貨 → 到店 → 取貨完成，下一個步驟標示進行中', () => {
    const steps = getOrderTimeline(buildOrder({ status: OrderStatus.已出貨, transferAt: '2026-12-26T01:00:00.000Z', paidAt: '2026-12-26T02:00:00.000Z', shippedAt: '2026-12-26T03:00:00.000Z' }))
    expect(keys(steps)).toEqual(['created', 'transfer', 'paid', 'shipped', 'arrived', 'completed'])
    expect(steps.map(step => step.done)).toEqual([true, true, true, true, false, false])
    expect(steps.find(step => step.current)?.key).toBe('arrived')
    expect(steps.find(step => step.key === 'shipped')?.time).toBe('2026-12-26T03:00:00.000Z')
  })
  it('站長沒標記到店就直接完成時，不顯示到店步驟', () => {
    const steps = getOrderTimeline(buildOrder({ status: OrderStatus.已完成, transferAt: '2026-12-26T01:00:00.000Z', paidAt: '2026-12-26T02:00:00.000Z', shippedAt: '2026-12-26T03:00:00.000Z', completedAt: '2026-12-27T00:00:00.000Z' }))
    expect(keys(steps)).not.toContain('arrived')
    expect(steps.every(step => step.done && !step.current)).toBe(true)
  })
  it('賣貨便：開立賣場 → 確認付款 → 出貨 → 取貨完成，沒有到店步驟', () => {
    const steps = getOrderTimeline(buildOrder({ shippingMethod: ShippingMethod.賣貨便, paymentMethod: PaymentMethod.賣貨便, myshipUrl: 'https://myship.7-11.com.tw/general/detail/GM1' }))
    expect(keys(steps)).toEqual(['created', 'myship', 'paid', 'shipped', 'completed'])
    expect(steps.find(step => step.current)?.key).toBe('paid')
  })
  it('面交：約定面交時間 → 面交完成', () => {
    const steps = getOrderTimeline(buildOrder({ shippingMethod: ShippingMethod.面交, status: OrderStatus.待面交, transferAt: '2026-12-26T01:00:00.000Z', paidAt: '2026-12-26T02:00:00.000Z' }))
    expect(keys(steps)).toEqual(['created', 'transfer', 'paid', 'meetup', 'completed'])
    expect(steps.find(step => step.current)?.key).toBe('meetup')
  })
  it('取消／退款只留已完成的步驟，最後接上取消或退款', () => {
    const cancelled = getOrderTimeline(buildOrder({ status: OrderStatus.已取消, cancelledAt: '2026-12-27T00:00:00.000Z' }))
    expect(keys(cancelled)).toEqual(['created', 'cancelled'])
    expect(cancelled.at(-1)?.label).toBe('已取消')
    const refunded = getOrderTimeline(buildOrder({ status: OrderStatus.已退款, transferAt: '2026-12-26T01:00:00.000Z', paidAt: '2026-12-26T02:00:00.000Z', cancelledAt: '2026-12-27T00:00:00.000Z' }))
    expect(keys(refunded)).toEqual(['created', 'transfer', 'paid', 'cancelled'])
    expect(refunded.at(-1)?.label).toBe('已退款')
    expect(refunded.some(step => step.current)).toBe(false)
  })
})

describe('getOrderTimeline 數位套件', () => {
  it('下單 → 回報匯款 → 確認入帳 → 派發套件，沒有出貨步驟', () => {
    const steps = getOrderTimeline(buildOrder({ shippingMethod: DIGITAL_SHIPPING_METHOD as ShippingMethod, status: OrderStatus.待確認入帳, transferAt: '2026-12-26T01:00:00.000Z' }))
    expect(keys(steps)).toEqual(['created', 'transfer', 'paid', 'completed'])
    expect(steps.find(step => step.current)?.key).toBe('paid')
  })
})
