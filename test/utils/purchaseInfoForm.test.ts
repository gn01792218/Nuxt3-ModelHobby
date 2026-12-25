import { describe, it, expect } from 'vitest'
import { createEmptyPurchaseInfoForm } from '@/utils/purchaseInfoForm'
import { parsePurchaseInfoInput } from '@/utils/modelInput'

describe('createEmptyPurchaseInfoForm', () => {
  it('初始值可以直接通過 server 的欄位檢查', () => {
    expect(parsePurchaseInfoInput(createEmptyPurchaseInfoForm()).error).toBeUndefined()
  })

  it('每次回傳新物件，不會互相影響', () => {
    const first = createEmptyPurchaseInfoForm()
    first.amount = 5
    expect(createEmptyPurchaseInfoForm().amount).toBe(1)
  })
})
