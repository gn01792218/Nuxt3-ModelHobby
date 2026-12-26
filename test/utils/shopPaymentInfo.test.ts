import { describe, expect, it } from 'vitest'
import { TW_BANKS } from '~/data/banks'
import {
  PAYMENT_ACCOUNT_LABEL_MAX_LENGTH, getAccountLengthHint, getPaymentAccountTitle, isPaymentInfoConfigured, isSamePaymentInfo, maskAccountNo, normalizePaymentInfo,
  resolvePaymentAccountInput, resolvePaymentInfo, validatePaymentAccount, validatePaymentInfo,
} from '~/utils/shopPaymentInfo'

const valid = { bankCode: '822', bankName: '中國信託', accountNo: '1234-5678-9012', accountName: '王大明' }

describe('shopPaymentInfo', () => {
  it('四個欄位都填才算設定完成', () => {
    expect(isPaymentInfoConfigured(valid)).toBe(true)
    expect(isPaymentInfoConfigured({ ...valid, accountName: ' ' })).toBe(false)
    expect(isPaymentInfoConfigured(null)).toBe(false)
  })
  it('銀行要在清單裡、帳號要是數字、戶名必填', () => {
    expect(validatePaymentInfo(valid)).toBeNull()
    expect(validatePaymentInfo(normalizePaymentInfo({}))).toContain('銀行')
    expect(validatePaymentInfo({ ...valid, accountName: '' })).toContain('戶名')
    expect(validatePaymentInfo({ ...valid, bankCode: '82' })).toContain('銀行')
    expect(validatePaymentInfo({ ...valid, bankCode: '999' })).toContain('銀行')
    expect(validatePaymentInfo({ ...valid, accountNo: 'abc' })).toContain('帳號')
  })
  it('銀行名稱一律依代碼從清單帶入，不採用輸入的名稱', () => {
    const resolved = resolvePaymentInfo({ ...valid, bankName: '假銀行' })
    expect(resolved.bankName).toBe('中國信託商業銀行')
    expect(resolved.accountNo).toBe('123456789012')
    expect(resolvePaymentInfo({ ...valid, bankCode: '999' }).bankName).toBe('')
  })
  it('銀行清單代碼都是 3 位數字且不重複', () => {
    const codes = TW_BANKS.map(bank => bank.code)
    expect(codes.every(code => /^\d{3}$/.test(code))).toBe(true)
    expect(new Set(codes).size).toBe(codes.length)
  })
  it('帳號位數跟該銀行常見位數不同才提醒，沒有位數資料的銀行不提醒', () => {
    expect(getAccountLengthHint('700', '12345678901234')).toBeNull()
    expect(getAccountLengthHint('700', '1234567890123')).toContain('14')
    expect(getAccountLengthHint('822', '12345678901234')).toBeNull()
    expect(getAccountLengthHint('005', '123')).toBeNull()
    expect(getAccountLengthHint('700', '')).toBeNull()
  })
  it('通知信只露出帳號末四碼', () => {
    expect(maskAccountNo('1234-5678-9012')).toBe('末四碼 9012')
    expect(maskAccountNo('')).toBe('')
  })
  it('只有銀行名稱寫法或帳號分隔符號不同不算變更', () => {
    expect(isSamePaymentInfo(valid, { ...valid, bankName: '中國信託商業銀行', accountNo: '123456789012' })).toBe(true)
    expect(isSamePaymentInfo(valid, { ...valid, accountNo: '123456789013' })).toBe(false)
    expect(isSamePaymentInfo(valid, { ...valid, bankCode: '808' })).toBe(false)
  })
  it('收款帳號名稱去頭尾空白、限制字數，非字串當成沒填', () => {
    expect(resolvePaymentAccountInput({ ...valid, label: '  主帳戶 ' }).label).toBe('主帳戶')
    expect(resolvePaymentAccountInput({ ...valid, label: 123 }).label).toBe('')
    expect(resolvePaymentAccountInput(null)).toEqual({ ...normalizePaymentInfo({}), label: '' })
    const input = resolvePaymentAccountInput(valid)
    expect(validatePaymentAccount({ ...input, label: 'a'.repeat(PAYMENT_ACCOUNT_LABEL_MAX_LENGTH) })).toBeNull()
    expect(validatePaymentAccount({ ...input, label: 'a'.repeat(PAYMENT_ACCOUNT_LABEL_MAX_LENGTH + 1) })).toContain('名稱')
    expect(validatePaymentAccount({ ...input, accountNo: '12' })).toContain('帳號')
  })
  it('清單名稱：有自訂名稱用名稱，沒有就用銀行名稱加帳號末四碼', () => {
    const input = resolvePaymentAccountInput(valid)
    expect(getPaymentAccountTitle({ ...input, label: '主帳戶' })).toBe('主帳戶')
    expect(getPaymentAccountTitle(input)).toBe('中國信託商業銀行 末四碼 9012')
  })
})
