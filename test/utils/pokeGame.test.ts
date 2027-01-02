import { describe, it, expect } from 'vitest'
import {
  arePokeGrandPrizesGone, buildPokeLayout, buildPokePrizeMail, canResolvePokeWin, countPokeMissHoles, countPokeUnopenedMisses, hasPokeGrandPrizeLeft, isPokeNavDotOn, parsePokeBoostInput, countOrderPokeChances, describeOrderPokePrizes, describePokePhysicalRedeem, formatPokeRedeemDate, getPokeWinDisplayStatus, isOrderPokePrizeToShip, isPokePrizeExpired, describeOrderPokeChances, getInitialPokeWinStatus, getOrderPokeAmount, getPokeBlocker, getPokeGridColumns,
  getPokeWinResolvedStatus, isPokeBoardAlmostDone, isPokePosterUrl, pickRecentPokeWins, isPokeWinTodo, parsePokeBoardInput, parsePokeBoardOpenEditableInput, parsePokeChanceGrantInput,
  parsePokeSettingsInput, toPublicPokePrizes,
} from '@/utils/pokeGame'
import { OrderStatus } from '@/types/order'

const USER = '123e4567-e89b-12d3-a456-426614174000'
const board = (override: Record<string, unknown> = {}) => ({
  name: '2027 新年盤',
  title: '新年洞洞樂',
  description: '',
  posterUrl: '',
  holeCount: 35,
  perUserLimit: 3,
  prizes: [
    { tier: '頭獎', type: 'physical', name: 'MG 鋼彈', couponId: null, kitSlug: null, quantity: 1 },
    { tier: '二獎', type: 'coupon', name: '折 100 元', couponId: 5, kitSlug: null, quantity: 4 },
    { tier: '三獎', type: 'kit', name: '數位套件', couponId: null, kitSlug: 'mini-zaku', quantity: 5 },
  ],
  ...override,
})

describe('parsePokeBoardInput', () => {
  it('合法的盤面原樣通過並去掉頭尾空白', () => {
    const result = parsePokeBoardInput(board({ title: '  新年\n洞洞樂 ' }))
    expect(result.error).toBeUndefined()
    expect(result.data?.title).toBe('新年 洞洞樂')
    expect(result.data?.prizes).toHaveLength(3)
  })
  it('獎品合計不能超過洞數', () => {
    expect(parsePokeBoardInput(board({ holeCount: 10 })).error).toBeUndefined()
    expect(parsePokeBoardInput(board({ holeCount: 10, prizes: [{ tier: '頭獎', type: 'physical', name: '鋼彈', couponId: null, kitSlug: null, quantity: 11 }] })).error)
      .toBe('獎品合計 11 個，超過洞數 10，請增加洞數或減少獎品')
  })
  it('洞數與每人上限的範圍', () => {
    expect(parsePokeBoardInput(board({ holeCount: 9 })).error).toBe('洞數要在 10～100 之間')
    expect(parsePokeBoardInput(board({ holeCount: 101 })).error).toBe('洞數要在 10～100 之間')
    expect(parsePokeBoardInput(board({ perUserLimit: 36 })).error).toBe('每人最多戳幾洞不能超過洞數')
    expect(parsePokeBoardInput(board({ perUserLimit: null })).data?.perUserLimit).toBeNull()
    expect(parsePokeBoardInput(board({ perUserLimit: '' })).data?.perUserLimit).toBeNull()
  })
  it('獎品種類要帶對應的券或套件', () => {
    expect(parsePokeBoardInput(board({ prizes: [{ tier: '頭獎', type: 'coupon', name: '券', couponId: null, quantity: 1 }] })).error).toBe('第 1 個獎項請選擇優惠券')
    expect(parsePokeBoardInput(board({ prizes: [{ tier: '頭獎', type: 'kit', name: '套件', kitSlug: '../x', quantity: 1 }] })).error).toBe('第 1 個獎項請選擇數位套件')
    expect(parsePokeBoardInput(board({ prizes: [{ tier: '頭獎', type: 'cash', name: '錢', quantity: 1 }] })).error).toBe('第 1 個獎項的獎品種類不正確')
    expect(parsePokeBoardInput(board({ prizes: [] })).error).toBe('請至少設定一個獎項')
  })
  it('實體獎品不保留券與套件欄位', () => {
    const result = parsePokeBoardInput(board({ prizes: [{ tier: '頭獎', type: 'physical', name: '鋼彈', couponId: 3, kitSlug: 'x', quantity: 1 }] }))
    expect(result.data?.prizes[0]).toEqual({ tier: '頭獎', type: 'physical', name: '鋼彈', couponId: null, kitSlug: null, quantity: 1, redeemBy: null, redeemNote: '', isGrand: false })
  })
  it('兌換期限與說明只給實體獎品，並檢查格式與上限', () => {
    const redeemBy = new Date(Date.now() + 30 * 86_400_000).toISOString()
    const physical = { tier: '頭獎', type: 'physical', name: '鋼彈', quantity: 1, redeemBy, redeemNote: ' 顏色隨機 ' }
    expect(parsePokeBoardInput(board({ prizes: [physical] })).data?.prizes[0]).toMatchObject({ redeemBy, redeemNote: '顏色隨機' })
    expect(parsePokeBoardInput(board({ prizes: [{ ...physical, type: 'coupon', couponId: 5 }] })).data?.prizes[0]).toMatchObject({ redeemBy: null, redeemNote: '' })
    expect(parsePokeBoardInput(board({ prizes: [{ ...physical, redeemBy: 'not-a-date' }] })).error).toBe('第 1 個獎項的兌換期限格式不正確')
    expect(parsePokeBoardInput(board({ prizes: [{ ...physical, redeemBy: new Date(Date.now() + 4 * 365 * 86_400_000).toISOString() }] })).error).toBe('第 1 個獎項的兌換期限最遠三年')
    expect(parsePokeBoardInput(board({ prizes: [{ ...physical, redeemNote: 'x'.repeat(101) }] })).error).toContain('兌換說明')
  })
  it('海報只接受洞洞樂自己上傳的圖', () => {
    expect(parsePokeBoardInput(board({ posterUrl: 'https://r2.example.com/images/poke_poster_1_ab.webp' })).error).toBeUndefined()
    expect(parsePokeBoardInput(board({ posterUrl: 'https://r2.example.com/images/site_logo_1.webp' })).error).toBe('海報圖網址不正確，請重新上傳')
    expect(isPokePosterUrl('http://r2.example.com/images/poke_poster_1.webp')).toBe(false)
  })
  it('開盤後能改的欄位不檢查獎品', () => {
    expect(parsePokeBoardOpenEditableInput({ name: 'a', title: 'b', perUserLimit: 2 }).data).toEqual({ name: 'a', title: 'b', description: '', posterUrl: '', perUserLimit: 2, prizeRedeems: [] })
  })
  it('開盤後可以改實體獎品的兌換期限與說明，準備中的盤面不帶這個欄位', () => {
    const prizeRedeems = [{ id: 3, redeemBy: null, redeemNote: '限面交' }]
    expect(parsePokeBoardOpenEditableInput({ name: 'a', title: 'b', prizeRedeems }).data?.prizeRedeems).toEqual(prizeRedeems)
    expect(parsePokeBoardOpenEditableInput({ name: 'a', title: 'b', prizeRedeems: [{ id: 'x' }] }).error).toBe('獎品兌換設定格式不正確')
    expect(parsePokeBoardOpenEditableInput({ name: 'a', title: 'b', prizeRedeems: 'x' }).error).toBe('獎品兌換設定格式不正確')
    expect(parsePokeBoardInput(board({ prizeRedeems })).data).not.toHaveProperty('prizeRedeems')
  })
})

describe('parsePokeSettingsInput / parsePokeChanceGrantInput', () => {
  it('設定', () => {
    const buy = { buyEnabled: true, buyPrice: 30, buyMaxPerOrder: 3 }
    expect(parsePokeSettingsInput({ enabled: true, spendPerChance: 1000, ...buy }).data).toEqual({ enabled: true, spendPerChance: 1000, ...buy })
    expect(parsePokeSettingsInput({ enabled: false, spendPerChance: null, ...buy, buyEnabled: false }).data).toEqual({ enabled: false, spendPerChance: null, ...buy, buyEnabled: false })
    expect(parsePokeSettingsInput({ enabled: 'yes' }).error).toBe('開放設定格式不正確')
    expect(parsePokeSettingsInput({ enabled: true, spendPerChance: 0, ...buy }).error).toBe('每滿幾元送 1 次要在 1～1000000 之間')
    expect(parsePokeSettingsInput({ enabled: true, spendPerChance: null, ...buy, buyEnabled: 'on' }).error).toBe('金錢加購設定格式不正確')
    expect(parsePokeSettingsInput({ enabled: true, spendPerChance: null, ...buy, buyPrice: 0 }).error).toBe('加購一次的價格要在 1～10000 之間')
    expect(parsePokeSettingsInput({ enabled: true, spendPerChance: null, ...buy, buyMaxPerOrder: 21 }).error).toBe('每筆最多加購幾次要在 1～20 之間')
  })
  it('手動發次數：會員 id 去重、次數範圍', () => {
    expect(parsePokeChanceGrantInput({ userIds: [USER, USER], amount: 2, note: ' 補償 ' }).data).toEqual({ userIds: [USER], amount: 2, note: '補償' })
    expect(parsePokeChanceGrantInput({ userIds: ['x'], amount: 1 }).error).toBe('會員資料不正確，請重新整理後再試')
    expect(parsePokeChanceGrantInput({ userIds: [USER], amount: 51 }).error).toBe('次數要在 1～50 之間')
    expect(parsePokeChanceGrantInput({ userIds: [], amount: 1 }).error).toBe('請選擇要發送的會員')
  })
})

describe('訂單送次數', () => {
  it('商品金額扣掉優惠、不含運費，每滿 X 元送 1 次', () => {
    expect(getOrderPokeAmount({ itemsTotal: 2600, discount: 100 })).toBe(2500)
    expect(getOrderPokeAmount({ itemsTotal: 100, discount: 300 })).toBe(0)
    expect(countOrderPokeChances(2500, 1000)).toBe(2)
    expect(countOrderPokeChances(999, 1000)).toBe(0)
    expect(countOrderPokeChances(5000, null)).toBe(0)
  })
  it('提示算出差多少到下一次', () => {
    expect(describeOrderPokeChances(2500, 1000)).toEqual({ chances: 2, toNext: 500 })
    expect(describeOrderPokeChances(3000, 1000)).toEqual({ chances: 3, toNext: 1000 })
    expect(describeOrderPokeChances(3000, null)).toBeNull()
  })
})

describe('buildPokeLayout', () => {
  it('每個獎品依數量出現、其餘是銘謝惠顧', () => {
    let seed = 7
    const random = (max: number) => { seed = (seed * 9301 + 49297) % 233280; return Math.floor(seed / 233280 * max) }
    const layout = buildPokeLayout([{ id: 1, quantity: 1 }, { id: 2, quantity: 3 }], 12, random)
    expect(layout).toHaveLength(12)
    expect(layout.filter(value => value === 1)).toHaveLength(1)
    expect(layout.filter(value => value === 2)).toHaveLength(3)
    expect(layout.filter(value => value === null)).toHaveLength(8)
  })
  it('獎品超過洞數時丟錯', () => {
    expect(() => buildPokeLayout([{ id: 1, quantity: 11 }], 10, () => 0)).toThrow()
  })
  it('洗牌會用到每個位置（randomInt 的範圍正確）', () => {
    const maxes: number[] = []
    buildPokeLayout([{ id: 1, quantity: 1 }], 5, (max) => { maxes.push(max); return max - 1 })
    expect(maxes).toEqual([5, 4, 3, 2])
  })
})

describe('盤面與狀態', () => {
  it('剩餘數量依已戳開的洞計算', () => {
    const flags = { isGrand: false, isBoost: false, isLastHole: false }
    const prizes = [{ id: 1, tier: '頭獎', type: 'physical', name: '鋼彈', quantity: 1, redeemBy: null, redeemNote: '', ...flags }, { id: 2, tier: '二獎', type: 'coupon', name: '券', quantity: 3, redeemBy: null, redeemNote: '', ...flags }]
    const result = toPublicPokePrizes(prizes, [{ position: 0, prizeId: 2 }, { position: 4, prizeId: null }, { position: 8, prizeId: 2 }])
    expect(result.map(prize => prize.remaining)).toEqual([1, 1])
  })
  it('發獎狀態', () => {
    expect(getInitialPokeWinStatus('physical')).toBe('pending')
    expect(getInitialPokeWinStatus('coupon')).toBe('granted')
    expect(getPokeWinResolvedStatus('pending')).toBe('shipped')
    expect(getPokeWinResolvedStatus('attached')).toBe('shipped')
    expect(getPokeWinResolvedStatus('forfeited')).toBeNull()
    expect(getPokeWinResolvedStatus('issue')).toBe('resolved')
    expect(getPokeWinResolvedStatus('granted')).toBeNull()
    expect(isPokeWinTodo('issue')).toBe(true)
    expect(isPokeWinTodo('shipped')).toBe(false)
    expect(isPokeWinTodo('pending')).toBe(false)
    expect(canResolvePokeWin('expired')).toBe(true)
    expect(canResolvePokeWin('attached')).toBe(true)
    expect(canResolvePokeWin('forfeited')).toBe(false)
  })
  it('不能戳的原因依序檢查', () => {
    const ok = { balance: 1, pokedOnBoard: 0, emailVerified: true }
    expect(getPokeBlocker(ok, 3)).toBeNull()
    expect(getPokeBlocker({ ...ok, emailVerified: false }, 3)).toContain('Email 驗證')
    expect(getPokeBlocker({ ...ok, pokedOnBoard: 3 }, 3)).toContain('最多戳 3 洞')
    expect(getPokeBlocker({ ...ok, pokedOnBoard: 3 }, null)).toBeNull()
    expect(getPokeBlocker({ ...ok, balance: -2 }, null)).toContain('-2')
    expect(getPokeBlocker({ ...ok, balance: 0 }, null)).toContain('沒有戳洞次數')
  })
  it('快戳完：剩下不到兩成才算，戳完或還很多都不算', () => {
    expect(isPokeBoardAlmostDone(50, 40)).toBe(true)
    expect(isPokeBoardAlmostDone(50, 39)).toBe(false)
    expect(isPokeBoardAlmostDone(50, 50)).toBe(false)
    expect(isPokeBoardAlmostDone(10, 9)).toBe(true)
  })
  it('最近開出：新的在前、不含銘謝惠顧與還沒戳的洞、最多幾個', () => {
    const at = (minute: number) => new Date(2027, 0, 1, 10, minute)
    const holes = [
      { prizeId: 1, pokedAt: at(1) }, { prizeId: null, pokedAt: at(5) }, { prizeId: 2, pokedAt: at(3) }, { prizeId: 3, pokedAt: null }, { prizeId: 4, pokedAt: at(2) },
    ]
    expect(pickRecentPokeWins(holes)).toEqual([2, 4, 1])
    expect(pickRecentPokeWins(holes, 2)).toEqual([2, 4])
  })
  it('欄數：挑最後一排最滿的，電腦最多 10 欄、手機最多 8 欄', () => {
    expect(getPokeGridColumns(12, false)).toBe(6)
    expect(getPokeGridColumns(35, false)).toBe(7)
    expect(getPokeGridColumns(50, false)).toBe(10)
    expect(getPokeGridColumns(100, false)).toBe(10)
    expect(getPokeGridColumns(50, true)).toBe(5)
    expect(getPokeGridColumns(100, true)).toBe(8)
    expect(getPokeGridColumns(35, true)).toBe(7)
    expect(getPokeGridColumns(12, true)).toBe(4)
  })
})

describe('實體獎品隨下一筆訂單寄出', () => {
  const now = new Date('2027-03-10T04:00:00Z')
  const deadline = '2027-03-31T16:00:00.000Z' //台灣時間 2027/04/01 00:00，最後一天是 3/31
  it('過了兌換期限（期限是隔天 00:00，不含當下）', () => {
    expect(isPokePrizeExpired(null, now)).toBe(false)
    expect(isPokePrizeExpired(deadline, now)).toBe(false)
    expect(isPokePrizeExpired(deadline, new Date(deadline))).toBe(true)
  })
  it('還在等下單、但過期的顯示為已過期，其他狀態照舊', () => {
    const later = new Date('2027-05-01T00:00:00Z')
    expect(getPokeWinDisplayStatus('pending', deadline, now)).toBe('pending')
    expect(getPokeWinDisplayStatus('pending', deadline, later)).toBe('expired')
    expect(getPokeWinDisplayStatus('shipped', deadline, later)).toBe('shipped')
    expect(getPokeWinDisplayStatus('pending', null, later)).toBe('pending')
  })
  it('兌換期限顯示最後一天（台灣時間）', () => {
    expect(formatPokeRedeemDate(deadline)).toMatch(/2027\D+03\D+31/)
  })
  it('怎麼拿：有期限時寫上期限', () => {
    expect(describePokePhysicalRedeem(deadline)).toContain(`請於 ${formatPokeRedeemDate(deadline)}（含當天）前下單`)
    expect(describePokePhysicalRedeem(null)).not.toContain('前下單')
    expect(describePokePhysicalRedeem(null)).toContain('下一筆')
  })
  it('通知信：主旨與內容單行化，附期限、說明與連結', () => {
    const mail = buildPokePrizeMail({ brand: '模型屋', boardTitle: '新年\n洞洞樂', tier: '頭獎', name: 'MG 鋼彈', redeemBy: deadline, redeemNote: '顏色隨機', shopUrl: 'https://example.com/shop', giftsUrl: 'https://example.com/User/Gifts' })
    expect(mail.subject).not.toMatch(/[\r\n]/)
    expect(mail.subject).toContain('頭獎')
    expect(mail.text).toContain('新年 洞洞樂')
    expect(mail.text).toContain(formatPokeRedeemDate(deadline))
    expect(mail.text).toContain('顏色隨機')
    expect(mail.text).toContain('https://example.com/shop')
    expect(mail.text).toContain('https://example.com/User/Gifts')
  })
  it('訂單上的獎品標題依訂單狀態', () => {
    expect(describeOrderPokePrizes(OrderStatus.待付款)).toBe('洞洞樂獎品會跟這筆訂單一起寄出')
    expect(describeOrderPokePrizes(OrderStatus.待出貨, true)).toContain('記得一起包')
    expect(describeOrderPokePrizes(OrderStatus.已出貨)).toBe('洞洞樂獎品已隨這筆訂單寄出')
    expect(describeOrderPokePrizes(OrderStatus.已退款)).toBe('洞洞樂獎品已隨這筆訂單寄出')
    expect(describeOrderPokePrizes(OrderStatus.已取消)).toContain('已作廢')
    expect(isOrderPokePrizeToShip(OrderStatus.待面交)).toBe(true)
    expect(isOrderPokePrizeToShip(OrderStatus.已完成)).toBe(false)
  })
})

describe('大獎、最後一洞獎與加碼', () => {
  const physical = { tier: '頭獎', type: 'physical', name: '鋼彈', couponId: null, kitSlug: null, quantity: 1 }
  it('大獎勾選：只接受 true', () => {
    expect(parsePokeBoardInput(board({ prizes: [{ ...physical, isGrand: true }] })).data?.prizes[0]?.isGrand).toBe(true)
    expect(parsePokeBoardInput(board({ prizes: [{ ...physical, isGrand: 'yes' }] })).data?.prizes[0]?.isGrand).toBe(false)
  })
  it('最後一洞獎：份數固定 1、不算大獎、不佔洞數，沒設是 null', () => {
    const result = parsePokeBoardInput(board({ holeCount: 10, prizes: [{ ...physical, quantity: 10 }], lastPrize: { ...physical, tier: '最後一洞賞', quantity: 99, isGrand: true } }))
    expect(result.error).toBeUndefined()
    expect(result.data?.lastPrize).toMatchObject({ tier: '最後一洞賞', quantity: 1, isGrand: false })
    expect(parsePokeBoardInput(board()).data?.lastPrize).toBeNull()
    expect(parsePokeBoardInput(board({ lastPrize: { ...physical, type: 'coupon' } })).error).toBe('最後一洞獎請選擇優惠券')
    expect(parsePokeBoardInput(board({ lastPrize: 'x' })).error).toBe('最後一洞獎格式不正確')
  })
  it('開盤後：沒送最後一洞獎代表不改，送 null 代表拿掉', () => {
    expect(parsePokeBoardOpenEditableInput({ name: 'a', title: 'b' }).data).not.toHaveProperty('lastPrize')
    expect(parsePokeBoardOpenEditableInput({ name: 'a', title: 'b', lastPrize: null }).data?.lastPrize).toBeNull()
    expect(parsePokeBoardOpenEditableInput({ name: 'a', title: 'b', lastPrize: physical }).data?.lastPrize).toMatchObject({ name: '鋼彈', quantity: 1 })
  })
  it('加碼：檢查方式跟一般獎項相同', () => {
    expect(parsePokeBoostInput({ ...physical, quantity: 3 }).data?.quantity).toBe(3)
    expect(parsePokeBoostInput({ ...physical, quantity: 0 }).error).toBe('加碼獎項的數量要在 1～100 之間')
  })
  const prize = (override: Record<string, unknown>) => ({ isGrand: false, isBoost: false, isLastHole: false, remaining: 1, ...override })
  it('大獎還在：有勾大獎看大獎，沒勾看任何獎品，最後一洞獎不算', () => {
    expect(hasPokeGrandPrizeLeft([prize({ isGrand: true, remaining: 0 }), prize({ remaining: 5 })])).toBe(false)
    expect(hasPokeGrandPrizeLeft([prize({ isGrand: true }), prize({ remaining: 0 })])).toBe(true)
    expect(hasPokeGrandPrizeLeft([prize({ remaining: 0 }), prize({ remaining: 2 })])).toBe(true)
    expect(hasPokeGrandPrizeLeft([prize({ remaining: 0 }), prize({ isLastHole: true })])).toBe(false)
  })
  it('主選單紅點：快戳完而且大獎還在', () => {
    const base = { status: 'open' as const, holeCount: 10, opened: Array.from({ length: 9 }, (_, position) => ({ position, prizeId: null })) }
    expect(isPokeNavDotOn({ ...base, prizes: [{ ...prize({ isGrand: true }), id: 1, tier: '頭獎', type: 'physical', name: 'x', quantity: 1, redeemBy: null, redeemNote: '' }] })).toBe(true)
    expect(isPokeNavDotOn({ ...base, prizes: [{ ...prize({ isGrand: true, remaining: 0 }), id: 1, tier: '頭獎', type: 'physical', name: 'x', quantity: 1, redeemBy: null, redeemNote: '' }] })).toBe(false)
    expect(isPokeNavDotOn(null)).toBe(false)
  })
  it('大獎全被戳走：要有勾大獎才提醒', () => {
    expect(arePokeGrandPrizesGone([{ isGrand: true, isLastHole: false, quantity: 1, won: 1 }, { isGrand: false, isLastHole: false, quantity: 3, won: 0 }])).toBe(true)
    expect(arePokeGrandPrizesGone([{ isGrand: true, isLastHole: false, quantity: 2, won: 1 }])).toBe(false)
    expect(arePokeGrandPrizesGone([{ isGrand: false, isLastHole: false, quantity: 1, won: 1 }])).toBe(false)
  })
  it('銘謝惠顧的洞數：最後一洞獎不佔洞；還沒戳開的扣掉已戳與還沒戳到的獎品', () => {
    const prizes = [{ isLastHole: false, quantity: 3, won: 1 }, { isLastHole: true, quantity: 1, won: 0 }]
    expect(countPokeMissHoles(20, prizes)).toBe(17)
    expect(countPokeUnopenedMisses({ holeCount: 20, pokedCount: 5, prizes })).toBe(13)
  })
  it('最後一洞獎的剩餘數量依虛擬洞計算', () => {
    const prizes = [{ id: 9, tier: '最後一洞賞', type: 'kit', name: '套件', quantity: 1, redeemBy: null, redeemNote: '', isGrand: false, isBoost: false, isLastHole: true }]
    expect(toPublicPokePrizes(prizes, [])[0]?.remaining).toBe(1)
    expect(toPublicPokePrizes(prizes, [{ position: -1, prizeId: 9 }])[0]?.remaining).toBe(0)
  })
})
