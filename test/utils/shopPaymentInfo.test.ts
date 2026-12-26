import { describe, expect, it } from 'vitest'
import { isPaymentInfoConfigured, normalizePaymentInfo, validatePaymentInfo } from '~/utils/shopPaymentInfo'

const valid = { bankCode: '822', bankName: '中國信託', accountNo: '1234-5678-9012', accountName: '王大明' }

describe('shopPaymentInfo', () => {
  it('四個欄位都填才算設定完成', () => {
    expect(isPaymentInfoConfigured(valid)).toBe(true)
    expect(isPaymentInfoConfigured({ ...valid, accountName: ' ' })).toBe(false)
    expect(isPaymentInfoConfigured(null)).toBe(false)
  })
  it('檢查銀行代碼與帳號格式，全部留空代表清除', () => {
    expect(validatePaymentInfo(valid)).toBeNull()
    expect(validatePaymentInfo(normalizePaymentInfo({}))).toBeNull()
    expect(validatePaymentInfo({ ...valid, bankCode: '82' })).toContain('銀行代碼')
    expect(validatePaymentInfo({ ...valid, accountNo: 'abc' })).toContain('帳號')
  })
})
