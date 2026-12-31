import { describe, expect, it } from 'vitest'
import {
  EMPTY_VACATION, VacationKind, findVacationBlock, formatTaiwanMonthDay, fromVacationForm, getActiveVacation, getVacationMessage, getVacationOrderError,
  getVacationReturnText, getVacationStatus, getListVacation, getVacationReminder, getVacationBlockMessage, getVacationAdminNotes, parseVacationInput, toPublicVacation, toShopVacation, toVacationForm, type ShopVacation,
} from '~/utils/shopVacation'

// 台灣時間 2027/1/3 12:00
const NOW = new Date('2027-01-03T04:00:00.000Z')
// 台灣時間某日 00:00
const twDay = (month: number, day: number) => new Date(Date.UTC(2027, month - 1, day) - 8 * 60 * 60 * 1000).toISOString()

function vacation(patch: Partial<ShopVacation> = {}): ShopVacation {
  return { ...EMPTY_VACATION, enabled: true, ...patch }
}

describe('getVacationStatus', () => {
  it('沒開啟、沒有設定都是營業中', () => {
    expect(getVacationStatus(null, NOW)).toEqual({ label: '營業中', active: false, scheduled: false })
    expect(getVacationStatus({ ...EMPTY_VACATION }, NOW).active).toBe(false)
  })
  it('開啟且沒有期間就是休假中', () => {
    expect(getVacationStatus(vacation(), NOW)).toEqual({ label: '休假中', active: true, scheduled: false })
  })
  it('開始日還沒到是已排定', () => {
    expect(getVacationStatus(vacation({ startsAt: twDay(1, 5) }), NOW)).toEqual({ label: '已排定 1/5 開始休假', active: false, scheduled: true })
  })
  it('結束時間（不含）一到自動恢復營業', () => {
    expect(getVacationStatus(vacation({ endsAt: twDay(1, 3) }), NOW).active).toBe(false)
    expect(getVacationStatus(vacation({ startsAt: twDay(1, 1), endsAt: twDay(1, 4) }), NOW).active).toBe(true)
  })
  it('預計恢復日只顯示，過了仍在休假', () => {
    expect(getVacationStatus(vacation({ returnDate: twDay(1, 2) }), NOW).active).toBe(true)
  })
})

describe('getActiveVacation', () => {
  it('全站優先於賣家', () => {
    const site = vacation({ message: '全站' })
    const seller = vacation({ message: '賣家' })
    expect(getActiveVacation(site, seller, NOW)).toEqual({ kind: VacationKind.Site, vacation: site })
  })
  it('全站沒休假才看賣家', () => {
    const seller = vacation()
    expect(getActiveVacation(vacation({ startsAt: twDay(2, 1) }), seller, NOW)).toEqual({ kind: VacationKind.Seller, vacation: seller })
    expect(getActiveVacation(null, null, NOW)).toBeNull()
  })
})

describe('findVacationBlock', () => {
  it('回傳第一件休假中的商品', () => {
    const listings = [{ id: 1, sellerVacation: null }, { id: 2, sellerVacation: vacation() }]
    expect(findVacationBlock(null, listings, NOW)?.listing.id).toBe(2)
    expect(findVacationBlock(vacation(), listings, NOW)?.listing.id).toBe(1)
    expect(findVacationBlock(null, [{ id: 1 }], NOW)).toBeNull()
  })
})

describe('顯示文字', () => {
  it('說明文字留空用預設', () => {
    expect(getVacationMessage({ kind: VacationKind.Site, vacation: vacation() })).toBe('商店休假中，暫停接受新訂單')
    expect(getVacationMessage({ kind: VacationKind.Seller, vacation: vacation() })).toBe('賣家休假中，暫停接受新訂單')
    expect(getVacationMessage({ kind: VacationKind.Site, vacation: vacation({ message: '出國中' }) })).toBe('出國中')
  })
  it('台灣日期不受執行環境時區影響', () => {
    expect(formatTaiwanMonthDay(twDay(1, 6))).toBe('1/6')
  })
  it('預計恢復日：結束日優先，過了不顯示', () => {
    expect(getVacationReturnText(vacation({ endsAt: twDay(1, 6), returnDate: twDay(1, 9) }), NOW)).toBe('預計 1/6 恢復營業')
    expect(getVacationReturnText(vacation({ returnDate: twDay(1, 9) }), NOW)).toBe('預計 1/9 恢復營業')
    expect(getVacationReturnText(vacation({ returnDate: twDay(1, 2) }), NOW)).toBe('')
    expect(getVacationReturnText(vacation(), NOW)).toBe('')
  })
  it('下單阻擋訊息依全站或賣家', () => {
    expect(getVacationOrderError({ kind: VacationKind.Site, vacation: vacation() }, 'A')).toContain('商店休假中')
    expect(getVacationOrderError({ kind: VacationKind.Seller, vacation: vacation() }, 'A')).toContain('「A」的賣家休假中')
  })
})

describe('parseVacationInput', () => {
  it('整理說明文字並檢查長度', () => {
    expect(parseVacationInput({ enabled: true, message: ' 出國\n中 ' }).data?.message).toBe('出國 中')
    expect(parseVacationInput({ enabled: true, message: 'a'.repeat(201) }).error).toBeDefined()
  })
  it('開關必填、日期格式要正確', () => {
    expect(parseVacationInput({}).error).toBeDefined()
    expect(parseVacationInput({ enabled: true, startsAt: 'x' }).error).toBeDefined()
  })
  it('結束日不能早於開始日', () => {
    expect(parseVacationInput({ enabled: true, startsAt: twDay(1, 5), endsAt: twDay(1, 5) }).error).toBe('結束日不能早於開始日')
  })
  it('有結束日時不存預計恢復日', () => {
    expect(parseVacationInput({ enabled: true, endsAt: twDay(1, 6), returnDate: twDay(1, 9) }).data?.returnDate).toBeNull()
  })
})

describe('資料轉換', () => {
  it('公開資料只帶開啟中的設定', () => {
    expect(toPublicVacation({ ...EMPTY_VACATION, message: '舊說明' })).toBeNull()
    expect(toPublicVacation(vacation())).toEqual(vacation())
  })
  it('資料庫沒有資料視為未開啟', () => {
    expect(toShopVacation(null)).toEqual(EMPTY_VACATION)
  })
  it('表單與儲存格式可以互轉', () => {
    const saved = fromVacationForm({ enabled: true, message: '', startDate: new Date(2027, 0, 5), endDate: new Date(2027, 0, 8), returnDate: new Date(2027, 0, 20) })
    expect(saved.startsAt).toBe(new Date(2027, 0, 5).toISOString())
    expect(saved.endsAt).toBe(new Date(2027, 0, 9).toISOString())
    expect(saved.returnDate).toBeNull()
    expect(fromVacationForm(toVacationForm(saved))).toEqual(saved)
  })
})

describe('getListVacation', () => {
  it('全站休假直接回傳全站', () => {
    expect(getListVacation(vacation(), [], NOW)?.kind).toBe(VacationKind.Site)
  })
  it('列表商品全都是休假中的賣家才顯示橫幅', () => {
    expect(getListVacation(null, [{ sellerVacation: vacation() }, { sellerVacation: vacation() }], NOW)?.kind).toBe(VacationKind.Seller)
    expect(getListVacation(null, [{ sellerVacation: vacation() }, { sellerVacation: null }], NOW)).toBeNull()
    expect(getListVacation(null, [], NOW)).toBeNull()
  })
  it('不同賣家設定不同時改用預設文字、不帶日期', () => {
    const active = getListVacation(null, [{ sellerVacation: vacation({ message: '出國中', endsAt: twDay(1, 5) }) }, { sellerVacation: vacation() }], NOW)
    expect(active?.kind).toBe(VacationKind.Seller)
    expect(getVacationMessage(active!)).toBe('賣家休假中，暫停接受新訂單')
    expect(getVacationReturnText(active!.vacation, NOW)).toBe('')
  })
})

describe('getVacationReminder', () => {
  it('自動恢復前三天內提醒剩幾天', () => {
    expect(getVacationReminder(vacation({ endsAt: twDay(1, 5) }), NOW)).toBe('1/5 自動恢復營業（剩 2 天）')
    expect(getVacationReminder(vacation({ endsAt: twDay(1, 10) }), NOW)).toBe('')
  })
  it('已過預計恢復日仍在休假時提醒關閉', () => {
    expect(getVacationReminder(vacation({ returnDate: twDay(1, 2) }), NOW)).toContain('已過預計恢復營業日 1/2')
    expect(getVacationReminder(vacation({ returnDate: twDay(1, 9) }), NOW)).toBe('')
  })
  it('沒在休假不提醒', () => {
    expect(getVacationReminder(vacation({ startsAt: twDay(1, 5), returnDate: twDay(1, 1) }), NOW)).toBe('')
    expect(getVacationReminder(null, NOW)).toBe('')
  })
})

describe('getVacationAdminNotes', () => {
  it('列出休假中與已排定的商店，營業中的不列', () => {
    const notes = getVacationAdminNotes({ site: vacation({ endsAt: twDay(1, 20) }), mine: vacation({ startsAt: twDay(1, 5) }) }, NOW)
    expect(notes).toEqual([
      { text: '全站商店：休假中，預計 1/20 恢復營業', reminder: '' },
      { text: '我的商店：已排定 1/5 開始休假', reminder: '' },
    ])
    expect(getVacationAdminNotes({ site: { ...EMPTY_VACATION }, mine: { ...EMPTY_VACATION } }, NOW)).toEqual([])
  })
  it('有提醒時不重複列預計恢復日', () => {
    const [note] = getVacationAdminNotes({ site: vacation({ endsAt: twDay(1, 4) }), mine: { ...EMPTY_VACATION } }, NOW)
    expect(note).toEqual({ text: '全站商店：休假中', reminder: '1/4 自動恢復營業（剩 1 天）' })
  })
})

describe('getVacationBlockMessage', () => {
  it('有休假中的商品回傳原因，沒有回傳空字串', () => {
    const listings = [{ title: 'A', sellerVacation: null }, { title: 'B', sellerVacation: vacation() }]
    expect(getVacationBlockMessage(null, listings, listing => listing.title, NOW)).toContain('「B」的賣家休假中')
    expect(getVacationBlockMessage(null, [{ title: 'A' }], listing => listing.title, NOW)).toBe('')
  })
})
