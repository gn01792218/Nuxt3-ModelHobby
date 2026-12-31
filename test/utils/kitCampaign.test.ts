import { describe, it, expect } from 'vitest'
import type { KitPromotion } from '~/types/digitalKit'
import {
    KIT_CAMPAIGN_LISTINGS_MAX, KIT_CAMPAIGN_ORDER_GRANT_MAX, describeKitCampaignQuantity, getKitCampaignGrantCount, getCartKitPromotions, getKitCampaignListingWarning, getKitCampaignStatus, getKitCampaignStockWarning, KIT_STOCK_LOW_THRESHOLD, getListingKitPromotions, isKitCampaignActive, matchKitCampaigns, parseKitCampaignInput,
} from '~/utils/kitCampaign'

const START = '2026-01-01T00:00:00.000Z'
const END = '2026-02-01T00:00:00.000Z'
const campaign = (overrides: Record<string, unknown> = {}) => ({ id: 1, kitSlug: 'mini', isActive: true, startsAt: START, endsAt: END, listingIds: [10, 11], ...overrides })
const promotion = (overrides: Partial<KitPromotion> = {}): KitPromotion => ({ id: 1, title: '新年買就送', kitSlug: 'mini', kitTitle: '小鋼丸', listingIds: [10, 11], perOrder: 1, perItem: false, perUserLimit: null, limited: false, startsAt: START, endsAt: END, ...overrides })
const MID = new Date('2026-01-15T00:00:00.000Z')

describe('活動期間與狀態', () => {
    it('啟用、已開始、未結束才算進行中（結束時間不含）', () => {
        expect(isKitCampaignActive(campaign(), MID)).toBe(true)
        expect(isKitCampaignActive(campaign(), new Date(START))).toBe(true)
        expect(isKitCampaignActive(campaign(), new Date(END))).toBe(false)
        expect(isKitCampaignActive(campaign({ isActive: false }), MID)).toBe(false)
    })
    it('後台狀態文字', () => {
        expect(getKitCampaignStatus(campaign(), MID)).toEqual({ label: '進行中', active: true })
        expect(getKitCampaignStatus(campaign(), new Date('2025-12-31T00:00:00.000Z')).label).toBe('尚未開始')
        expect(getKitCampaignStatus(campaign(), new Date(END)).label).toBe('已結束')
        expect(getKitCampaignStatus(campaign({ isActive: false }), MID).label).toBe('已停用')
    })
})

describe('matchKitCampaigns：確認入帳時的送禮判斷', () => {
    it('訂單成立時間在期間內、含任一活動商品才送', () => {
        expect(matchKitCampaigns([campaign()], { createdAt: MID, listingIds: [99, 11] })).toHaveLength(1)
        expect(matchKitCampaigns([campaign()], { createdAt: MID, listingIds: [99] })).toHaveLength(0)
        expect(matchKitCampaigns([campaign()], { createdAt: END, listingIds: [10] })).toHaveLength(0)
        expect(matchKitCampaigns([campaign()], { createdAt: '2025-12-31T23:59:59.000Z', listingIds: [10] })).toHaveLength(0)
    })
    it('停用的活動不送', () => {
        expect(matchKitCampaigns([campaign({ isActive: false })], { createdAt: MID, listingIds: [10] })).toHaveLength(0)
    })
})

describe('前台宣傳', () => {
    it('商品參加的進行中活動', () => {
        expect(getListingKitPromotions([promotion()], 10, MID)).toHaveLength(1)
        expect(getListingKitPromotions([promotion()], 12, MID)).toHaveLength(0)
        expect(getListingKitPromotions([promotion()], 10, new Date(END))).toHaveLength(0)
    })
    it('購物車：符合的活動都列出（同一盒有多個活動時各自計算，跟 server 相同）', () => {
        const list = [promotion(), promotion({ id: 2, title: '另一個活動', listingIds: [12] }), promotion({ id: 3, kitSlug: 'other', kitTitle: '小鋼丸', listingIds: [13] })]
        expect(getCartKitPromotions(list, [10, 12], MID).map(item => item.id)).toEqual([1, 2])
        expect(getCartKitPromotions(list, [99], MID)).toEqual([])
    })
})

describe('parseKitCampaignInput', () => {
    const valid = { kitSlug: 'mini-robot-mk1', name: ' 新年 ', title: '新年買就送', message: '謝謝', isActive: true, startsAt: START, endsAt: END, listingIds: [10, '11', 10] }
    it('合法輸入：去空白、商品去重，盒數預設每張訂單 1 盒、不倍增、不限每人', () => {
        expect(parseKitCampaignInput(valid)).toEqual({ data: { ...valid, name: '新年', listingIds: [10, 11], perOrder: 1, perItem: false, perUserLimit: null } })
    })
    it('盒數設定', () => {
        expect(parseKitCampaignInput({ ...valid, perOrder: '2', perItem: true, perUserLimit: '5' }).data).toMatchObject({ perOrder: 2, perItem: true, perUserLimit: 5 })
        expect(parseKitCampaignInput({ ...valid, perUserLimit: '' }).data?.perUserLimit).toBeNull()
        expect(parseKitCampaignInput({ ...valid, perItem: 'true' }).data?.perItem).toBe(false)
        expect(parseKitCampaignInput({ ...valid, perOrder: 0 }).error).toBeTruthy()
        expect(parseKitCampaignInput({ ...valid, perOrder: 11 }).error).toBeTruthy()
        expect(parseKitCampaignInput({ ...valid, perUserLimit: 0 }).error).toBeTruthy()
        expect(parseKitCampaignInput({ ...valid, perUserLimit: 1.5 }).error).toBeTruthy()
    })
    it('格式錯誤回傳錯誤', () => {
        expect(parseKitCampaignInput({ ...valid, kitSlug: '../x' }).error).toBeTruthy()
        expect(parseKitCampaignInput({ ...valid, title: '' }).error).toBeTruthy()
        expect(parseKitCampaignInput({ ...valid, name: '名\u0007' }).error).toBeTruthy()
        expect(parseKitCampaignInput({ ...valid, startsAt: null }).error).toBeTruthy()
        expect(parseKitCampaignInput({ ...valid, endsAt: START }).error).toBe('結束日不能早於開始日')
        expect(parseKitCampaignInput({ ...valid, listingIds: [] }).error).toBeTruthy()
        expect(parseKitCampaignInput({ ...valid, listingIds: [0] }).error).toBeTruthy()
        expect(parseKitCampaignInput({ ...valid, listingIds: Array.from({ length: KIT_CAMPAIGN_LISTINGS_MAX + 1 }, (_, index) => index + 1) }).error).toBeTruthy()
    })
    it('停用只認明確的 false', () => {
        expect(parseKitCampaignInput({ ...valid, isActive: undefined }).data?.isActive).toBe(true)
        expect(parseKitCampaignInput({ ...valid, isActive: false }).data?.isActive).toBe(false)
    })
})

describe('getKitCampaignGrantCount：一張訂單送幾盒', () => {
    const rule = (overrides: Record<string, unknown> = {}) => ({ listingIds: [10, 11], perOrder: 1, perItem: false, perUserLimit: null, ...overrides })
    const items = [{ listingId: 10, quantity: 2 }, { listingId: 11, quantity: 1 }, { listingId: 99, quantity: 5 }, { listingId: null, quantity: 1 }]
    it('沒有活動商品不送', () => {
        expect(getKitCampaignGrantCount(rule(), [{ listingId: 99, quantity: 3 }], 0, null)).toBe(0)
    })
    it('每張訂單固定盒數，或依活動商品件數倍增（不算其他商品）', () => {
        expect(getKitCampaignGrantCount(rule({ perOrder: 2 }), items, 0, null)).toBe(2)
        expect(getKitCampaignGrantCount(rule({ perItem: true }), items, 0, null)).toBe(3)
        expect(getKitCampaignGrantCount(rule({ perOrder: 2, perItem: true }), items, 0, null)).toBe(6)
    })
    it('單張訂單有上限', () => {
        expect(getKitCampaignGrantCount(rule({ perOrder: 10, perItem: true }), [{ listingId: 10, quantity: 100 }], 0, null)).toBe(KIT_CAMPAIGN_ORDER_GRANT_MAX)
    })
    it('受每人上限與套件限量限制', () => {
        expect(getKitCampaignGrantCount(rule({ perItem: true, perUserLimit: 4 }), items, 2, null)).toBe(2)
        expect(getKitCampaignGrantCount(rule({ perUserLimit: 2 }), items, 3, null)).toBe(0)
        expect(getKitCampaignGrantCount(rule({ perItem: true }), items, 0, 1)).toBe(1)
        expect(getKitCampaignGrantCount(rule(), items, 0, 0)).toBe(0)
    })
    it('買家看到的盒數說明', () => {
        expect(describeKitCampaignQuantity({ perOrder: 1, perItem: false, perUserLimit: null })).toBe('每筆訂單送 1 盒')
        expect(describeKitCampaignQuantity({ perOrder: 2, perItem: true, perUserLimit: 5 })).toBe('每買 1 件送 2 盒，每人最多 5 盒')
    })
})

describe('getKitCampaignStockWarning', () => {
    it('套件送完或快送完時提醒；不限量、已停用、已結束不提醒', () => {
        expect(getKitCampaignStockWarning(campaign(), 0, MID)).toContain('套件已送完')
        expect(getKitCampaignStockWarning(campaign(), KIT_STOCK_LOW_THRESHOLD, MID)).toContain(`只剩 ${KIT_STOCK_LOW_THRESHOLD} 盒`)
        expect(getKitCampaignStockWarning(campaign(), KIT_STOCK_LOW_THRESHOLD + 1, MID)).toBeNull()
        expect(getKitCampaignStockWarning(campaign(), null, MID)).toBeNull()
        expect(getKitCampaignStockWarning(campaign({ isActive: false }), 0, MID)).toBeNull()
        expect(getKitCampaignStockWarning(campaign(), 0, new Date(END))).toBeNull()
    })
})

describe('getKitCampaignListingWarning', () => {
    it('活動商品沒上架時提醒；已停用、已結束不提醒', () => {
        expect(getKitCampaignListingWarning({ ...campaign(), listedCount: 0 }, MID)).toContain('都沒有上架')
        expect(getKitCampaignListingWarning({ ...campaign(), listedCount: 1 }, MID)).toContain('有 1 個')
        expect(getKitCampaignListingWarning({ ...campaign(), listedCount: 2 }, MID)).toBeNull()
        expect(getKitCampaignListingWarning({ ...campaign({ isActive: false }), listedCount: 0 }, MID)).toBeNull()
        expect(getKitCampaignListingWarning({ ...campaign(), listedCount: 0 }, new Date(END))).toBeNull()
    })
})
