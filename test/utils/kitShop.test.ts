import { describe, it, expect } from 'vitest'
import { testKit } from '../fixtures/digitalKit'
import { KIT_ORDER_MAX_QUANTITY, KIT_PRICE_MAX, getShopKitPath, parseKitCheckoutInput, parseKitSaleSetting, pickShopKitSuggestions, toShopKit } from '~/utils/kitShop'

describe('parseKitSaleSetting', () => {
    it('上架要有售價，售價是正整數，說明去頭尾空白', () => {
        expect(parseKitSaleSetting({ price: '199', onSale: true, saleNote: '  好玩\n' })).toEqual({ data: { price: 199, onSale: true, saleNote: '好玩' } })
        expect(parseKitSaleSetting({ price: '', onSale: true, saleNote: '' }).error).toContain('上架前請先設定售價')
        expect(parseKitSaleSetting({ price: '', onSale: false, saleNote: '' })).toEqual({ data: { price: null, onSale: false, saleNote: '' } })
        expect(parseKitSaleSetting({ price: 0, onSale: false, saleNote: '' }).error).toBeDefined()
        expect(parseKitSaleSetting({ price: 1.5, onSale: false, saleNote: '' }).error).toBeDefined()
        expect(parseKitSaleSetting({ price: KIT_PRICE_MAX + 1, onSale: false, saleNote: '' }).error).toBeDefined()
        expect(parseKitSaleSetting({ price: 100, onSale: 'yes', saleNote: '' }).error).toBeDefined()
    })
})

describe('parseKitCheckoutInput', () => {
    const valid = { kitSlug: 'mini-robot-mk1', quantity: 2, note: '', agreeTerms: true, agreeNoRefund: true, expectedTotal: 398 }
    it('白名單欄位，備註空白時為 null', () => {
        expect(parseKitCheckoutInput({ ...valid, extra: 'x' })).toEqual({ data: { kitSlug: 'mini-robot-mk1', quantity: 2, note: null, expectedTotal: 398 } })
    })
    it('一定要同意服務條款與不可退款', () => {
        expect(parseKitCheckoutInput({ ...valid, agreeTerms: false }).error).toContain('服務條款')
        expect(parseKitCheckoutInput({ ...valid, agreeNoRefund: false }).error).toContain('不可退款')
        expect(parseKitCheckoutInput({ ...valid, agreeNoRefund: 'true' }).error).toContain('不可退款')
    })
    it('數量與套件代碼要合法', () => {
        expect(parseKitCheckoutInput({ ...valid, quantity: 0 }).error).toBeDefined()
        expect(parseKitCheckoutInput({ ...valid, quantity: KIT_ORDER_MAX_QUANTITY + 1 }).error).toBeDefined()
        expect(parseKitCheckoutInput({ ...valid, kitSlug: '../x' }).error).toBeDefined()
        expect(parseKitCheckoutInput({ ...valid, expectedTotal: -1 }).error).toBeDefined()
    })
})

describe('toShopKit', () => {
    it('只帶套件摘要、可動部位、水貼數、售價與是否售完', () => {
        const kit = toShopKit(testKit, { price: 150, saleNote: '說明' }, false)
        expect(kit).toMatchObject({ slug: testKit.slug, price: 150, saleNote: '說明', soldOut: false, decalCount: testKit.decals.length, partCount: testKit.parts.length })
        expect(kit.movableParts).toEqual(testKit.parts.filter(part => part.joint).map(part => part.joint!.label))
        expect(kit).not.toHaveProperty('parts')
        expect(kit).not.toHaveProperty('runners')
    })
    it('商品頁網址會編碼', () => {
        expect(getShopKitPath('mini-robot-mk1')).toBe('/shop/kits/mini-robot-mk1')
    })
})

describe('pickShopKitSuggestions', () => {
    const kits = [
        { slug: 'a', soldOut: false },
        { slug: 'b', soldOut: true },
        { slug: 'c', soldOut: false },
        { slug: 'd', soldOut: false },
        { slug: 'e', soldOut: false },
    ]
    const slugs = (result: { kits: { slug: string }[] }) => result.kits.map(kit => kit.slug)

    it('不推售完與排除的套件，照原本順序取前幾個，total 是可推薦的總數', () => {
        const result = pickShopKitSuggestions(kits, { exclude: ['a'], limit: 2 })
        expect(slugs(result)).toEqual(['c', 'd'])
        expect(result.total).toBe(3)
    })

    it('prefer 的排前面，彼此維持原本順序', () => {
        expect(slugs(pickShopKitSuggestions(kits, { prefer: ['e', 'c', 'b'], limit: 3 }))).toEqual(['c', 'e', 'a'])
    })

    it('沒有可推薦的套件時回空清單', () => {
        expect(pickShopKitSuggestions(kits, { exclude: ['a', 'c', 'd', 'e'], limit: 3 })).toEqual({ kits: [], total: 0 })
        expect(pickShopKitSuggestions(kits, { limit: 0 }).kits).toEqual([])
    })
})
