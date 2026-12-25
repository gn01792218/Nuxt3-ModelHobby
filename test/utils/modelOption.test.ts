import { describe, expect, it } from 'vitest'
import {
  buildModelOptionLists,
  DEFAULT_NEW_MODEL_SCALE,
  getUnknownModelOptionFixes,
  getValidModelOptionValues,
  emptyModelOptionLists,
  isValidModelOptionOrder,
  moveItem,
  MODEL_OPTION_NAME_MAX_LENGTH,
  NO_SCALE,
  normalizeModelOptionName,
  OTHER_BRAND,
  OTHER_THEME,
  renameOptionInModels,
  withCurrentOption,
} from '~/utils/modelOption'

describe('normalizeModelOptionName', () => {
  it('去頭尾空白並合併連續空白', () => {
    expect(normalizeModelOptionName('brand', '  邊境模型_Border   model ')).toEqual({ name: '邊境模型_Border model' })
  })
  it('空白、非字串、過長、控制字元回傳錯誤', () => {
    expect(normalizeModelOptionName('brand', '   ').error).toBe('請輸入品牌名稱')
    expect(normalizeModelOptionName('theme', 123).error).toBe('請輸入題材名稱')
    expect(normalizeModelOptionName('brand', 'a'.repeat(MODEL_OPTION_NAME_MAX_LENGTH + 1)).error).toContain('最多')
    expect(normalizeModelOptionName('brand', 'a\u0007b').error).toContain('不允許')
  })
  it('比例只接受「1:數字」', () => {
    expect(normalizeModelOptionName('scale', '1:35')).toEqual({ name: '1:35' })
    expect(normalizeModelOptionName('scale', '1/35').error).toContain('1:數字')
    expect(normalizeModelOptionName('scale', '1:0').error).toContain('1:數字')
    expect(normalizeModelOptionName('scale', '2:35').error).toContain('1:數字')
  })
  it('不能使用系統保留名稱', () => {
    expect(normalizeModelOptionName('brand', OTHER_BRAND).error).toContain('系統保留')
    expect(normalizeModelOptionName('theme', OTHER_THEME).error).toContain('系統保留')
    //別的種類的保留名稱可以用
    expect(normalizeModelOptionName('brand', OTHER_THEME)).toEqual({ name: OTHER_THEME })
  })
})

describe('buildModelOptionLists', () => {
  it('依排序分組，保留選項放在固定位置', () => {
    const lists = buildModelOptionLists([
      { id: 1, kind: 'brand', name: '萌_Meng', sortOrder: 2 },
      { id: 2, kind: 'brand', name: '田宮_Tamiya', sortOrder: 1 },
      { id: 3, kind: 'scale', name: '1:35', sortOrder: 1 },
      { id: 4, kind: 'theme', name: '二戰', sortOrder: 1 },
      { id: 5, kind: 'unknown', name: 'x', sortOrder: 1 },
    ])
    expect(lists).toEqual({
      brand: ['田宮_Tamiya', '萌_Meng', OTHER_BRAND],
      scale: [NO_SCALE, '1:35'],
      theme: ['二戰', OTHER_THEME],
    })
  })
  it('排序相同時依 id，資料表裡誤存的保留名稱不重複出現', () => {
    const lists = buildModelOptionLists([
      { id: 9, kind: 'theme', name: '韓戰', sortOrder: 1 },
      { id: 3, kind: 'theme', name: '越戰', sortOrder: 1 },
      { id: 4, kind: 'theme', name: OTHER_THEME, sortOrder: 0 },
    ])
    expect(lists.theme).toEqual(['越戰', '韓戰', OTHER_THEME])
  })
  it('沒有資料時只有保留選項', () => {
    expect(emptyModelOptionLists()).toEqual({ brand: [OTHER_BRAND], scale: [NO_SCALE], theme: [OTHER_THEME] })
  })
})

describe('withCurrentOption', () => {
  it('目前的值不在清單裡時補在最前面', () => {
    expect(withCurrentOption(['a', 'b'], 'old')).toEqual(['old', 'a', 'b'])
    expect(withCurrentOption(['a', 'b'], 'a')).toEqual(['a', 'b'])
    expect(withCurrentOption(['a'], null)).toEqual(['a'])
  })
})

describe('isValidModelOptionOrder', () => {
  it('必須剛好是現有的全部 id、不重複', () => {
    expect(isValidModelOptionOrder([3, 1, 2], [1, 2, 3])).toBe(true)
    expect(isValidModelOptionOrder([1, 2], [1, 2, 3])).toBe(false)
    expect(isValidModelOptionOrder([1, 1, 2], [1, 2, 3])).toBe(false)
    expect(isValidModelOptionOrder([1, 2, 4], [1, 2, 3])).toBe(false)
    expect(isValidModelOptionOrder('1,2,3', [1, 2, 3])).toBe(false)
    expect(isValidModelOptionOrder([1, 2, 3.5], [1, 2, 3])).toBe(false)
  })
})

describe('moveItem', () => {
  it('往前或往後移一格，超出範圍不變', () => {
    expect(moveItem(['a', 'b', 'c'], 1, -1)).toEqual(['b', 'a', 'c'])
    expect(moveItem(['a', 'b', 'c'], 1, 1)).toEqual(['a', 'c', 'b'])
    expect(moveItem(['a', 'b', 'c'], 0, -1)).toEqual(['a', 'b', 'c'])
    expect(moveItem(['a', 'b', 'c'], 2, 1)).toEqual(['a', 'b', 'c'])
  })
})

describe('renameOptionInModels', () => {
  it('只改到該種類用舊名稱的模型', () => {
    const models = [{ brand: '舊', theme: '舊' }, { brand: '別的' }]
    renameOptionInModels(models, 'brand', '舊', '新')
    expect(models).toEqual([{ brand: '新', theme: '舊' }, { brand: '別的' }])
  })
})

describe("getValidModelOptionValues", () => {
  const lists = { brand: ["萌_Meng", OTHER_BRAND], scale: [NO_SCALE, "1:35", DEFAULT_NEW_MODEL_SCALE], theme: ["二戰", OTHER_THEME] }
  it("沒有上次的值時用預設值", () => {
    expect(getValidModelOptionValues(lists)).toEqual({ brand: undefined, scale: DEFAULT_NEW_MODEL_SCALE, theme: OTHER_THEME })
  })
  it("沿用仍在清單裡的上次值", () => {
    expect(getValidModelOptionValues(lists, { brand: "萌_Meng", scale: "1:35", theme: "二戰" })).toEqual({ brand: "萌_Meng", scale: "1:35", theme: "二戰" })
  })
  it("上次的值已被改名或刪除時換成預設值", () => {
    expect(getValidModelOptionValues(lists, { brand: "舊品牌", scale: "1:76", theme: "舊題材" })).toEqual({ brand: undefined, scale: DEFAULT_NEW_MODEL_SCALE, theme: OTHER_THEME })
  })
  it("預設比例不在清單裡時用無比例", () => {
    expect(getValidModelOptionValues({ ...lists, scale: [NO_SCALE, "1:35"] }).scale).toBe(NO_SCALE)
  })
  it("清單還沒載入成功時保留上次的值，比例預設 1:72", () => {
    expect(getValidModelOptionValues(null, { brand: "萌_Meng", theme: "二戰" })).toEqual({ brand: "萌_Meng", scale: DEFAULT_NEW_MODEL_SCALE, theme: "二戰" })
    expect(getValidModelOptionValues(null)).toEqual({ brand: undefined, scale: DEFAULT_NEW_MODEL_SCALE, theme: OTHER_THEME })
  })
})

describe("getUnknownModelOptionFixes", () => {
  const lists = { brand: ["萌_Meng", OTHER_BRAND], scale: [NO_SCALE, "1:35", DEFAULT_NEW_MODEL_SCALE], theme: ["二戰", OTHER_THEME] }
  it("只換掉有值但已不在清單裡的欄位", () => {
    expect(getUnknownModelOptionFixes(lists, { brand: "舊品牌", scale: "1:35", theme: "舊題材" })).toEqual({ brand: undefined, theme: OTHER_THEME })
    expect(getUnknownModelOptionFixes(lists, { scale: "1:76" })).toEqual({ scale: DEFAULT_NEW_MODEL_SCALE })
  })
  it("沒選的欄位不補預設值", () => {
    expect(getUnknownModelOptionFixes(lists, { brand: null, scale: undefined, theme: "二戰" })).toEqual({})
  })
})
