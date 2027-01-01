import { describe, it, expect } from 'vitest'
import { createPokePrizeForm, toPokeFormNumber, toPokePrizePayload } from '@/utils/pokePrizeForm'
import { parsePokeBoostInput } from '@/utils/pokeGame'

describe('洞洞樂獎項表單', () => {
  it('數字欄位：空白是 null、不是數字給 NaN', () => {
    expect(toPokeFormNumber('')).toBeNull()
    expect(toPokeFormNumber('3')).toBe(3)
    expect(toPokeFormNumber('x')).toBeNaN()
  })
  it('兌換期限來回換算不會差一天', () => {
    const redeemBy = new Date(2027, 2, 1).toISOString() //表單選 2/28，存成隔天 00:00
    const form = createPokePrizeForm({ tier: '頭獎', type: 'physical', name: '鋼彈', quantity: 1, redeemBy, redeemNote: '限面交', isGrand: true })
    const payload = toPokePrizePayload(form)
    expect(payload.redeemBy).toBe(redeemBy)
    expect(payload).toMatchObject({ quantity: 1, redeemNote: '限面交', isGrand: true })
    expect(parsePokeBoostInput(payload).error).toBeUndefined()
  })
  it('預設值：實體獎品、數量 1、不是大獎', () => {
    expect(toPokePrizePayload(createPokePrizeForm())).toMatchObject({ type: 'physical', quantity: 1, redeemBy: null, isGrand: false })
  })
})
