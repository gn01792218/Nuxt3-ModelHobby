import { describe, it, expect } from 'vitest'
import { bytesToBase64 } from '@/utils/base64'
import {
  SHOPEE_TEMPLATE_FILE_NAME_MAX,
  SHOPEE_TEMPLATE_MAX_BYTES,
  describeShopeeTemplate,
  parseShopeeTemplateUpload,
  validateShopeeTemplateFile,
} from '@/utils/shopeeTemplateFile'

const XLSX_BYTES = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3])

describe('validateShopeeTemplateFile', () => {
  it('合格的 .xlsx 回傳 null，副檔名不分大小寫', () => {
    expect(validateShopeeTemplateFile('mass_upload.xlsx', XLSX_BYTES)).toBeNull()
    expect(validateShopeeTemplateFile('MASS_UPLOAD.XLSX', XLSX_BYTES)).toBeNull()
  })

  it('檔名、副檔名、大小或檔案格式不符時回傳錯誤訊息', () => {
    expect(validateShopeeTemplateFile('', XLSX_BYTES)).toContain('檔名')
    expect(validateShopeeTemplateFile(`${'a'.repeat(SHOPEE_TEMPLATE_FILE_NAME_MAX)}.xlsx`, XLSX_BYTES)).toContain('檔名')
    expect(validateShopeeTemplateFile('template.xls', XLSX_BYTES)).toContain('.xlsx')
    expect(validateShopeeTemplateFile('template.xlsx', new Uint8Array())).toContain('空')
    expect(validateShopeeTemplateFile('template.xlsx', new Uint8Array(SHOPEE_TEMPLATE_MAX_BYTES + 1))).toContain('MB')
    expect(validateShopeeTemplateFile('template.xlsx', new Uint8Array([1, 2, 3, 4]))).toContain('格式')
  })
})

describe('parseShopeeTemplateUpload', () => {
  it('解析檔名（去除前後空白）與 base64 內容', () => {
    expect(parseShopeeTemplateUpload({ fileName: ' 範本.xlsx ', data: bytesToBase64(XLSX_BYTES) })).toEqual({ fileName: '範本.xlsx', bytes: XLSX_BYTES })
  })

  it('欄位缺少、型別不符、base64 不合法或內容過大時回傳錯誤訊息', () => {
    expect(parseShopeeTemplateUpload(null)).toBe('請選擇範本檔案')
    expect(parseShopeeTemplateUpload({ fileName: 'a.xlsx', data: 123 })).toBe('請選擇範本檔案')
    expect(parseShopeeTemplateUpload({ fileName: 'a.xlsx', data: '###' })).toBe('檔案內容格式錯誤')
    expect(parseShopeeTemplateUpload({ fileName: 'a.xlsx', data: 'A'.repeat(SHOPEE_TEMPLATE_MAX_BYTES * 2) })).toContain('MB')
    expect(parseShopeeTemplateUpload({ fileName: 'a.xls', data: bytesToBase64(XLSX_BYTES) })).toContain('.xlsx')
  })
})

describe('describeShopeeTemplate', () => {
  it('顯示檔名與台灣時區的儲存時間', () => {
    expect(describeShopeeTemplate({ fileName: 'mass_upload.xlsx', updatedAt: '2026-12-14T02:05:00.000Z' })).toBe('mass_upload.xlsx（2026/12/14 10:05 儲存）')
    //跨日、午夜顯示 00 而不是 24
    expect(describeShopeeTemplate({ fileName: 'a.xlsx', updatedAt: '2026-12-31T16:30:00.000Z' })).toBe('a.xlsx（2027/1/1 00:30 儲存）')
  })
})
