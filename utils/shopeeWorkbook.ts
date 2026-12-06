import type { ShopeeExportRow } from "./shopeeExport"
import {
  SHOPEE_DATA_START_ROW,
  SHOPEE_KEY_ROW,
  SHOPEE_LABEL_ROW,
  SHOPEE_MAX_ROWS,
  SHOPEE_TEMPLATE_SHEET,
  getShopeeChannelValues,
  resolveShopeeTemplateColumns,
} from "./shopeeExport"

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

// 把匯出列填進使用者選的蝦皮範本（只在瀏覽器處理，不上傳伺服器），保留範本其他內容（第 2 列賣場資訊、下拉選單、其他工作表）
// exceljs 體積大，只在匯出時才載入；成功回傳 xlsx Blob，範本格式不符時回傳錯誤訊息
export async function fillShopeeTemplate(template: ArrayBuffer, rows: ShopeeExportRow[], enabledChannels: string[]): Promise<Blob | string> {
  if (!rows.length) return '沒有可以匯出的商品'
  if (rows.length > SHOPEE_MAX_ROWS) return `蝦皮一次最多上傳 ${SHOPEE_MAX_ROWS} 筆`

  const { default: ExcelJS } = await import('exceljs')
  const workbook = new ExcelJS.Workbook()
  try {
    await workbook.xlsx.load(template)
  }
  catch {
    return '無法讀取範本，請選擇從蝦皮賣家中心下載的 .xlsx 範本'
  }
  const sheet = workbook.getWorksheet(SHOPEE_TEMPLATE_SHEET)
  if (!sheet) return `範本沒有「${SHOPEE_TEMPLATE_SHEET}」工作表，請重新從蝦皮賣家中心下載基礎模板`

  const resolved = resolveShopeeTemplateColumns(sheet.getRow(SHOPEE_KEY_ROW).values as unknown[], sheet.getRow(SHOPEE_LABEL_ROW).values as unknown[])
  if (typeof resolved === 'string') return resolved
  const channelValues = getShopeeChannelValues(resolved.channels, enabledChannels)
  if (typeof channelValues === 'string') return channelValues
  //資料列要從空白開始，避免舊資料混在一起上傳
  let hasData = false
  sheet.eachRow((row, rowNumber) => { if (rowNumber >= SHOPEE_DATA_START_ROW && row.hasValues) hasData = true })
  if (hasData) return '範本已經填過商品資料，請使用剛下載的空白範本'

  rows.forEach((row, index) => {
    const excelRow = sheet.getRow(SHOPEE_DATA_START_ROW + index)
    for (const [key, value] of Object.entries(row.values)) excelRow.getCell(resolved.columns[key]).value = value
    for (const [column, value] of Object.entries(channelValues)) excelRow.getCell(Number(column)).value = value
    excelRow.commit()
  })
  const buffer = await workbook.xlsx.writeBuffer()
  return new Blob([buffer], { type: XLSX_MIME })
}
