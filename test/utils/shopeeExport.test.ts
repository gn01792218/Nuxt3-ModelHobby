import { describe, it, expect } from 'vitest'
import {
  SHOPEE_CHANNEL_OFF,
  SHOPEE_CHANNEL_ON,
  SHOPEE_COLUMNS,
  SHOPEE_DEFAULT_SETTING,
  SHOPEE_DESCRIPTION_MAX,
  SHOPEE_IMAGE_COLUMNS,
  buildShopeeDescription,
  buildShopeeExportPlan,
  countShopeeChars,
  getShopeeChannelValues,
  getShopeeParentSku,
  getShopeeTitle,
  htmlToPlainText,
  normalizeShopeeExportSetting,
  resolveShopeeTemplateColumns,
  toShopeeExportSettingData,
  validateShopeeExportSetting,
} from '@/utils/shopeeExport'
import { ModelScale, type Model } from '~/types/model'
import { ListingStatus, PriceRuleMode } from '~/types/shop'
import { buildListing } from '../fixtures/shopListings'

const LONG_TITLE = '虎式戰車 1/35 完成品 含展示底座'
const setting = { categoryId: '101387', channels: ['7-ELEVEN', '全家'], priceRule: { mode: PriceRuleMode.倍率, value: 1.1 } }
const toUrl = (img: string) => `https://cdn.example/${img}`
const toMainUrl = (img: string) => `https://main.example/${img}`
const urls = { finishImage: toUrl, mainImage: toMainUrl }

function shopeeListing(overrides: Parameters<typeof buildListing>[0] = {}) {
  return buildListing({ alsoOnShopee: true, title: LONG_TITLE, description: '<p>盒況良好</p>', ...overrides })
}

describe('normalizeShopeeExportSetting / validateShopeeExportSetting', () => {
  it('沒設定過時用預設值', () => {
    expect(normalizeShopeeExportSetting(null)).toEqual(SHOPEE_DEFAULT_SETTING)
  })
  it('去頭尾空白，物流只保留範本有的名稱', () => {
    expect(normalizeShopeeExportSetting({ categoryId: ' 101387 ', channels: ['全家', '黑貓', 1] })).toEqual({ categoryId: '101387', channels: ['全家'], priceRule: null })
  })
  it('加價規則可從 priceRule 物件或 DB 欄位取出，不合法時視為不加價', () => {
    expect(normalizeShopeeExportSetting({ categoryId: '', channels: [], priceRule: { mode: 'add', value: '100' } }).priceRule).toEqual({ mode: PriceRuleMode.加固定金額, value: 100 })
    expect(normalizeShopeeExportSetting({ categoryId: '', channels: [], priceRuleMode: 'multiply', priceRuleValue: 1.1 }).priceRule).toEqual({ mode: PriceRuleMode.倍率, value: 1.1 })
    expect(normalizeShopeeExportSetting({ categoryId: '', channels: [], priceRuleMode: '', priceRuleValue: 0 }).priceRule).toBeNull()
  })
  it('轉成 DB 欄位時不加價存空字串', () => {
    expect(toShopeeExportSettingData({ categoryId: '', channels: ['全家'], priceRule: null })).toEqual({ categoryId: '', channels: ['全家'], priceRuleMode: '', priceRuleValue: 0 })
    expect(toShopeeExportSettingData(setting)).toMatchObject({ priceRuleMode: 'multiply', priceRuleValue: 1.1 })
  })
  it('分類代碼只能是數字或留空，物流至少一種', () => {
    expect(validateShopeeExportSetting({ categoryId: '', channels: ['全家'], priceRule: null })).toBeNull()
    expect(validateShopeeExportSetting({ categoryId: 'abc', channels: ['全家'], priceRule: null })).toContain('分類代碼')
    expect(validateShopeeExportSetting({ categoryId: '101387', channels: [], priceRule: null })).toContain('物流')
    expect(validateShopeeExportSetting({ categoryId: '101387', channels: ['全家'], priceRule: { mode: PriceRuleMode.倍率, value: 20 } })).toContain('倍率')
  })
})

describe('htmlToPlainText', () => {
  it('段落、換行、清單轉成換行，拿掉圖片與標籤並還原 HTML 實體', () => {
    const html = '<p>盒況&amp;零件<br>完整</p><ul><li>說明書</li><li>水貼</li></ul><p><img src="a.jpg"></p><p>&lt;注意&gt;</p>'
    expect(htmlToPlainText(html)).toBe('盒況&零件\n完整\n・說明書\n・水貼\n\n<注意>')
  })
  it('空值回傳空字串', () => {
    expect(htmlToPlainText(null)).toBe('')
    expect(htmlToPlainText('<p></p>')).toBe('')
  })
})

describe('buildShopeeDescription', () => {
  it('只放上架描述，不附加模型品牌、比例、類型', () => {
    const { text, truncated } = buildShopeeDescription({ description: '<p>盒況良好</p>' })
    expect(text).toBe('盒況良好')
    expect(truncated).toBe(false)
  })
  it('沒有描述時為空字串', () => {
    expect(buildShopeeDescription({ description: null }).text).toBe('')
  })
  it('超過字數上限時截短', () => {
    const { text, truncated } = buildShopeeDescription({ description: `<p>${'字'.repeat(SHOPEE_DESCRIPTION_MAX + 5)}</p>` })
    expect(truncated).toBe(true)
    expect(countShopeeChars(text)).toBe(SHOPEE_DESCRIPTION_MAX)
  })
})

describe('getShopeeTitle', () => {
  const model = (scale?: ModelScale) => ({ name_zh: '虎式戰車', scale } as Model)

  it('標題結尾加上斜線格式的比例', () => {
    expect(getShopeeTitle({ title: '虎式戰車 完成品', model: model(ModelScale.S72) })).toBe('虎式戰車 完成品 1/72')
  })
  it('無比例或沒填比例時不加', () => {
    expect(getShopeeTitle({ title: '虎式戰車 完成品', model: model(ModelScale.S0) })).toBe('虎式戰車 完成品')
    expect(getShopeeTitle({ title: '虎式戰車 完成品', model: model() })).toBe('虎式戰車 完成品')
  })
  it('標題已含該比例（任一寫法）時不重複加', () => {
    expect(getShopeeTitle({ title: '虎式戰車 1/35 完成品', model: model(ModelScale.S35) })).toBe('虎式戰車 1/35 完成品')
    expect(getShopeeTitle({ title: '虎式戰車 1:35 完成品', model: model(ModelScale.S35) })).toBe('虎式戰車 1:35 完成品')
  })
  it('沒有本站標題時用模型名稱加比例', () => {
    expect(getShopeeTitle({ title: null, model: model(ModelScale.S35) })).toBe('虎式戰車 1/35')
  })
})

describe('buildShopeeExportPlan', () => {
  it('填入名稱、描述、貨號、蝦皮售價（依加價規則）、可買數量、分類與圖片', () => {
    const listing = shopeeListing({ price: 1200, quantity: 3, reserved: 1, imgs: ['a.jpg', 'b.jpg'] })
    const plan = buildShopeeExportPlan([listing], setting, urls)
    expect(plan.skipped).toEqual([])
    expect(plan.warnings).toEqual([])
    expect(plan.rows[0].values).toEqual({
      [SHOPEE_COLUMNS.category]: '101387',
      [SHOPEE_COLUMNS.name]: LONG_TITLE,
      [SHOPEE_COLUMNS.description]: '盒況良好',
      [SHOPEE_COLUMNS.parentSku]: getShopeeParentSku(listing),
      [SHOPEE_COLUMNS.dangerousGoods]: 'No',
      [SHOPEE_COLUMNS.price]: 1320,
      [SHOPEE_COLUMNS.stock]: 2,
      [SHOPEE_COLUMNS.cover]: 'https://cdn.example/a.jpg',
      [SHOPEE_IMAGE_COLUMNS[0]]: 'https://cdn.example/b.jpg',
    })
  })

  it('手填的蝦皮售價優先於加價規則', () => {
    const plan = buildShopeeExportPlan([shopeeListing({ price: 1200, shopeePrice: 1500 })], setting, urls)
    expect(plan.rows[0].values[SHOPEE_COLUMNS.price]).toBe(1500)
  })

  it('沒手填也沒加價規則時用本站售價並提醒', () => {
    const plan = buildShopeeExportPlan([shopeeListing({ price: 1200, imgs: ['a.jpg'] })], { ...setting, priceRule: null }, urls)
    expect(plan.rows[0].values[SHOPEE_COLUMNS.price]).toBe(1200)
    expect(plan.warnings.map(issue => issue.message)).toEqual([expect.stringContaining('加價規則')])
  })

  it('蝦皮售價超出範圍時略過', () => {
    const plan = buildShopeeExportPlan([shopeeListing({ price: 499000 })], setting, urls)
    expect(plan.rows).toEqual([])
    expect(plan.skipped[0].message).toContain('蝦皮售價')
  })

  it('分類代碼留空時不填分類', () => {
    const plan = buildShopeeExportPlan([shopeeListing({ imgs: ['a.jpg'] })], { ...setting, categoryId: '' }, urls)
    expect(plan.rows[0].values).not.toHaveProperty(SHOPEE_COLUMNS.category)
  })

  it('圖片最多 9 張：主圖片 + 商品圖片 1～8', () => {
    const imgs = Array.from({ length: 12 }, (_, index) => `${index}.jpg`)
    const { values } = buildShopeeExportPlan([shopeeListing({ imgs })], setting, urls).rows[0]
    expect(values[SHOPEE_COLUMNS.cover]).toBe(toUrl('0.jpg'))
    expect(SHOPEE_IMAGE_COLUMNS.map(column => values[column])).toEqual(imgs.slice(1, 9).map(toUrl))
  })

  it('略過沒勾同時掛蝦皮、名稱字數不符、可買數量為 0 的商品', () => {
    const plan = buildShopeeExportPlan([
      shopeeListing({ alsoOnShopee: false }),
      shopeeListing({ title: '虎式' }),
      shopeeListing({ title: '字'.repeat(61) }),
      shopeeListing({ reserved: 3 }),
    ], setting, urls)
    expect(plan.rows).toEqual([])
    expect(plan.skipped.map(issue => issue.message)).toEqual([
      expect.stringContaining('同時掛蝦皮'),
      expect.stringContaining('目前 2 字'),
      expect.stringContaining('目前 61 字'),
      '可買數量為 0',
    ])
  })

  it('沒有圖片、主圖片重複、非上架中時照樣匯出並提醒；重複的主圖片留空', () => {
    const plan = buildShopeeExportPlan([
      shopeeListing({ imgs: ['same.jpg'] }),
      shopeeListing({ imgs: ['same.jpg', 'other.jpg'], status: ListingStatus.已下架 }),
      shopeeListing({ imgs: [] }),
    ], setting, urls)
    expect(plan.rows).toHaveLength(3)
    expect(plan.rows[1].values).not.toHaveProperty(SHOPEE_COLUMNS.cover)
    expect(plan.rows[1].values[SHOPEE_IMAGE_COLUMNS[0]]).toBe(toUrl('other.jpg'))
    expect(plan.warnings.map(issue => issue.message)).toEqual([
      expect.stringContaining('已下架'),
      expect.stringContaining('主商品圖片與其他商品重複'),
      expect.stringContaining('沒有商品圖片'),
    ])
  })

  it('沒有實拍照時用購買紀錄對應的完成照', () => {
    const listing = shopeeListing({ purchaseInfo: { id: 1, status: 1, amount: 3, finishInfo: { id: 1, gallery: ['finish.jpg'] } } })
    expect(buildShopeeExportPlan([listing], setting, urls).rows[0].values[SHOPEE_COLUMNS.cover]).toBe(toUrl('finish.jpg'))
  })

  it('沒有實拍照也沒有完成照時用模型主圖當主商品圖片', () => {
    const listing = shopeeListing()
    listing.model = { ...listing.model, main_img: 'main.jpg' }
    const plan = buildShopeeExportPlan([listing], setting, urls)
    expect(plan.rows[0].values[SHOPEE_COLUMNS.cover]).toBe(toMainUrl('main.jpg'))
    expect(plan.rows[0].values).not.toHaveProperty(SHOPEE_IMAGE_COLUMNS[0])
    expect(plan.warnings).toEqual([])
  })

  it('有實拍照時不附加模型主圖', () => {
    const listing = shopeeListing({ imgs: ['a.jpg'] })
    listing.model = { ...listing.model, main_img: 'main.jpg' }
    const { values } = buildShopeeExportPlan([listing], setting, urls).rows[0]
    expect(values[SHOPEE_COLUMNS.cover]).toBe(toUrl('a.jpg'))
    expect(values).not.toHaveProperty(SHOPEE_IMAGE_COLUMNS[0])
  })
})

describe('resolveShopeeTemplateColumns', () => {
  const requiredKeys = [...Object.values(SHOPEE_COLUMNS), ...SHOPEE_IMAGE_COLUMNS]
  // 索引 0 不用，與 exceljs 的 row.values 相同
  const keys = [undefined, ...requiredKeys.map(key => `${key}|0|0`), 'channel_id.30005|0|0', 'channel_id.30006|0|0']
  const labels = [undefined, ...requiredKeys.map(() => '欄位'), '7-ELEVEN', '全家']

  it('依第 1 列代碼找欄位序號，物流欄位用第 3 列名稱', () => {
    const resolved = resolveShopeeTemplateColumns(keys, labels)
    if (typeof resolved === 'string') throw new Error(resolved)
    expect(resolved.columns[SHOPEE_COLUMNS.category]).toBe(1)
    expect(resolved.columns[SHOPEE_COLUMNS.name]).toBe(2)
    expect(resolved.channels).toEqual([
      { label: '7-ELEVEN', column: requiredKeys.length + 1 },
      { label: '全家', column: requiredKeys.length + 2 },
    ])
  })
  it('缺必要欄位或沒有物流欄位時回傳錯誤訊息', () => {
    expect(resolveShopeeTemplateColumns(keys.filter(key => key !== 'ps_price|0|0'), labels)).toContain('ps_price')
    expect(resolveShopeeTemplateColumns(keys.slice(0, -2), labels)).toContain('物流')
  })
})

describe('getShopeeChannelValues', () => {
  const channels = [{ label: '7-ELEVEN', column: 30 }, { label: '店到家宅配', column: 31 }]
  it('設定開啟的填開啟，其他填關閉', () => {
    expect(getShopeeChannelValues(channels, ['7-ELEVEN', '全家'])).toEqual({ 30: SHOPEE_CHANNEL_ON, 31: SHOPEE_CHANNEL_OFF })
  })
  it('範本沒有任何開啟的物流時回傳錯誤訊息', () => {
    expect(getShopeeChannelValues(channels, ['全家'])).toContain('蝦皮匯出設定')
  })
})
