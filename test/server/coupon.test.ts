import { describe, it, expect, vi } from 'vitest'
import type { Coupon } from '@prisma/client'
import { CouponDiscountType, CouponDistribution } from '~/types/coupon'

// toMyCouponsResponse 只做計算；模組頂層會載入 Prisma client，這裡換成空物件，不連資料庫
vi.mock('@/server/utils/prisma', () => ({ prisma: {} }))
const { toMyCouponsResponse } = await import('~/server/utils/coupon')

const NOW = new Date('2027-01-10T00:00:00.000Z')
function coupon(overrides: Partial<Coupon> = {}): Coupon {
    return {
        id: 1, name: '內部名稱', title: '新年券', description: '', distribution: CouponDistribution.會員專屬, code: null,
        discountType: CouponDiscountType.折抵金額, discountValue: 100, maxDiscount: null, minSpend: 0, coinBonus: 0,
        startsAt: null, endsAt: null, totalLimit: null, perUserLimit: null, usedCount: 0,
        scopeListingIds: [], scopeBrands: [], scopeTypes: [], scopeScales: [], scopeThemes: [], scopeStatuses: [],
        promote: false, isActive: true, createdAt: NOW, updatedAt: NOW,
        ...overrides,
    }
}

describe('toMyCouponsResponse', () => {
    it('依本人的使用紀錄算可用狀態與剩餘次數，可用的排前面', () => {
        const used = coupon({ id: 1, perUserLimit: 1 })
        const fresh = coupon({ id: 2, perUserLimit: 2 })
        const result = toMyCouponsResponse([{ coupon: used }, { coupon: fresh }], [], [{ couponId: 1 }], NOW)
        expect(result.member.map(item => [item.id, item.usable, item.remainingUses, item.statusText])).toEqual([
            [2, true, 2, '可使用'],
            [1, false, 0, '已使用'],
        ])
    })

    it('全站優惠排除已發完的，優惠碼才帶代碼', () => {
        const code = coupon({ id: 3, distribution: CouponDistribution.優惠碼, code: 'HELLO', promote: true })
        const auto = coupon({ id: 4, distribution: CouponDistribution.自動套用, code: null, promote: true })
        const soldOut = coupon({ id: 5, distribution: CouponDistribution.自動套用, promote: true, totalLimit: 10, usedCount: 10 })
        const result = toMyCouponsResponse([], [code, auto, soldOut], [], NOW)
        expect(result.sitewide.map(item => [item.id, item.code])).toEqual([[3, 'HELLO'], [4, null]])
        expect(JSON.stringify(result)).not.toContain('內部名稱')
    })

    it('只送模幣的優惠碼帶枚數，領過後標「已領取」', () => {
        const coin = coupon({ id: 6, distribution: CouponDistribution.優惠碼, code: 'COIN50', promote: true, discountType: CouponDiscountType.只送模幣, discountValue: 0, coinBonus: 50, perUserLimit: 1 })
        const fresh = toMyCouponsResponse([], [coin], [], NOW).sitewide[0]
        expect(fresh).toMatchObject({ usable: true, code: 'COIN50', coinBonus: 50, discountType: CouponDiscountType.只送模幣 })
        const redeemed = toMyCouponsResponse([], [coin], [{ couponId: 6 }], NOW).sitewide[0]
        expect(redeemed).toMatchObject({ usable: false, statusText: '已領取' })
    })
})
