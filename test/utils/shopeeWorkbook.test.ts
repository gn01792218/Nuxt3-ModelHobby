import { describe, it, expect } from 'vitest'
import ExcelJS from 'exceljs'
import { fillShopeeTemplate, validateShopeeTemplate } from '@/utils/shopeeWorkbook'
import { SHOPEE_COLUMNS, SHOPEE_DATA_START_ROW, SHOPEE_IMAGE_COLUMNS, SHOPEE_TEMPLATE_SHEET, type ShopeeExportRow } from '@/utils/shopeeExport'

const KEYS = [...Object.values(SHOPEE_COLUMNS), ...SHOPEE_IMAGE_COLUMNS]
const CHANNELS = ['7-ELEVEN', '全家']

// 模擬蝦皮基礎模板：第 1 列欄位代碼、第 2 列賣場資訊、第 3 列中文名稱，資料從第 7 列開始
async function buildTemplate(options: { sheetName?: string, withData?: boolean } = {}) {
  const workbook = new ExcelJS.Workbook()
  workbook.addWorksheet('功能說明')
  const sheet = workbook.addWorksheet(options.sheetName ?? SHOPEE_TEMPLATE_SHEET)
  sheet.getRow(1).values = [...KEYS.map(key => `${key}|0|0`), 'channel_id.30005|0|0', 'channel_id.30006|0|0']
  sheet.getRow(2).values = ['basic', 'hash', '0', 'shop']
  sheet.getRow(3).values = [...KEYS.map(() => '欄位'), ...CHANNELS]
  if (options.withData) sheet.getRow(SHOPEE_DATA_START_ROW).values = ['舊資料']
  return await workbook.xlsx.writeBuffer() as ArrayBuffer
}

const rows: ShopeeExportRow[] = [
  { listingId: 1, values: { [SHOPEE_COLUMNS.name]: '虎式戰車 1/35 完成品', [SHOPEE_COLUMNS.price]: 1200 } },
  { listingId: 2, values: { [SHOPEE_COLUMNS.name]: '豹式戰車 1/35 未組裝', [SHOPEE_COLUMNS.price]: 800 } },
]

describe('fillShopeeTemplate', () => {
  it('從第 7 列填入資料與物流，保留範本其他內容', async () => {
    const result = await fillShopeeTemplate(await buildTemplate(), rows, ['全家'])
    if (typeof result === 'string') throw new Error(result)

    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.load(await result.arrayBuffer())
    const sheet = workbook.getWorksheet(SHOPEE_TEMPLATE_SHEET)!
    const nameColumn = KEYS.indexOf(SHOPEE_COLUMNS.name) + 1
    const priceColumn = KEYS.indexOf(SHOPEE_COLUMNS.price) + 1
    expect(workbook.worksheets.map(ws => ws.name)).toEqual(['功能說明', SHOPEE_TEMPLATE_SHEET])
    expect(sheet.getRow(2).values).toEqual([undefined, 'basic', 'hash', '0', 'shop'])
    expect(sheet.getRow(SHOPEE_DATA_START_ROW).getCell(nameColumn).value).toBe('虎式戰車 1/35 完成品')
    expect(sheet.getRow(SHOPEE_DATA_START_ROW + 1).getCell(priceColumn).value).toBe(800)
    expect(sheet.getRow(SHOPEE_DATA_START_ROW).getCell(KEYS.length + 1).value).toBe('關閉')
    expect(sheet.getRow(SHOPEE_DATA_START_ROW).getCell(KEYS.length + 2).value).toBe('開啟')
  })

  it('範本格式不符或已有資料時回傳錯誤訊息', async () => {
    expect(await fillShopeeTemplate(new ArrayBuffer(8), rows, CHANNELS)).toContain('無法讀取範本')
    expect(await fillShopeeTemplate(await buildTemplate({ sheetName: '其他' }), rows, CHANNELS)).toContain(SHOPEE_TEMPLATE_SHEET)
    expect(await fillShopeeTemplate(await buildTemplate({ withData: true }), rows, CHANNELS)).toContain('空白範本')
    expect(await fillShopeeTemplate(await buildTemplate(), rows, ['蝦皮店到店'])).toContain('蝦皮匯出設定')
    expect(await fillShopeeTemplate(await buildTemplate(), [], CHANNELS)).toBe('沒有可以匯出的商品')
  })
})

describe('validateShopeeTemplate', () => {
  it('空白基礎模板通過檢查', async () => {
    expect(await validateShopeeTemplate(await buildTemplate())).toBeNull()
  })

  it('讀不到、缺工作表或已有資料時回傳錯誤訊息', async () => {
    expect(await validateShopeeTemplate(new ArrayBuffer(8))).toContain('無法讀取範本')
    expect(await validateShopeeTemplate(await buildTemplate({ sheetName: '其他' }))).toContain(SHOPEE_TEMPLATE_SHEET)
    expect(await validateShopeeTemplate(await buildTemplate({ withData: true }))).toContain('空白範本')
  })
})
