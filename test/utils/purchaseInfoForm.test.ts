import { describe, it, expect } from 'vitest'
import { createEmptyExtraCost, createEmptyPurchaseInfoForm, toPurchaseInfoForm } from '@/utils/purchaseInfoForm'
import { Currency } from '~/types/model'
import type { PurchaseInfo } from '~/types/purchaseInfo'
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

describe('toPurchaseInfoForm', () => {
  it('追加金額逐筆複製，改表單不會動到原資料', () => {
    const source = { ...createEmptyPurchaseInfoForm(), id: 1, extraCosts: [{ id: 3, name: '蝕刻片', price: 250, currency: Currency.TW }] } as unknown as PurchaseInfo
    const form = toPurchaseInfoForm(source)
    form.extraCosts![0].price = 300
    form.extraCosts!.push(createEmptyExtraCost())
    expect(source.extraCosts).toEqual([{ id: 3, name: '蝕刻片', price: 250, currency: Currency.TW }])
  })

  it('沒有追加金額時給空陣列', () => {
    const source = { ...createEmptyPurchaseInfoForm(), id: 1, extraCosts: undefined } as unknown as PurchaseInfo
    expect(toPurchaseInfoForm(source).extraCosts).toEqual([])
  })
})
