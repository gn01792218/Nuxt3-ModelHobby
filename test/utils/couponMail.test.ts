import { describe, expect, it } from 'vitest'
import { CouponDistribution } from '~/types/coupon'
import { COUPON_REFUND_NOTICE } from '~/utils/coupon'
import { buildCouponGrantedMail } from '~/utils/couponMail'
import { formatOrderTime } from '~/utils/order'

const coupon = {
  id: 1, title: '老客人\r\n專屬', description: '', distribution: CouponDistribution.會員專屬, ruleText: '免運費',
  conditions: ['每人限用 1 次'], startsAt: null, endsAt: '2027-02-01T00:00:00.000Z',
}

describe('buildCouponGrantedMail', () => {
  it('附上優惠內容、期限、退還規則提醒與連結，主旨去掉換行', () => {
    const { subject, text } = buildCouponGrantedMail(coupon, { myCouponsUrl: 'https://example.com/User/Coupons', shopUrl: 'https://example.com/shop' })
    expect(subject).not.toMatch(/[\r\n]/)
    expect(text).toContain('優惠內容：免運費')
    expect(text).toContain('・每人限用 1 次')
    expect(text).toContain(`使用期限：${formatOrderTime(coupon.endsAt)} 前`)
    expect(text).toContain(COUPON_REFUND_NOTICE)
    expect(text).toContain('https://example.com/User/Coupons')
  })
  it('主旨開頭用網站簡稱', () => {
    expect(buildCouponGrantedMail(coupon, { myCouponsUrl: '', shopUrl: '' }).subject).toMatch(/^【模時間】/)
    expect(buildCouponGrantedMail(coupon, { myCouponsUrl: '', shopUrl: '', brand: '新站\n' }).subject).toMatch(/^【新站】/)
  })
})
