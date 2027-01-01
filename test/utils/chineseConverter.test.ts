import { describe, it, expect } from 'vitest'
import * as OpenCC from 'opencc-js'
import { toSimplifiedChinese } from '@/utils/chineseConverter'

// 對照整包 opencc-js 的 hk → cn 轉換器，確認只載入子字典後結果完全相同
const fullConverter = OpenCC.Converter({ from: 'hk', to: 'cn' })

const SAMPLES = [
  '鋼彈', '戰車', '飛機', '軍艦', '機動戰士', '萬代', '田宮', '長谷川', '威龍',
  '繁體中文', '简体中文', '裏面', '裡面', '着色', '著色', '衞生', '衛生', '綫', '線',
  '麪包', '麵包', '爲什麼', '為什麼', '眾人', '衆人', '纔', '才', '瞭解', '計畫', '項鍊',
  '乾坤', '乾燥', '後來', '皇后', '髮型', '發動機', '鐘錶', '鍾馗', '台灣', '臺灣',
  '噴漆', '塗裝', '舊化', '水貼', '1/35 四號戰車 H型', 'RG 1/144 獨角獸鋼彈',
  'MG 自由鋼彈 Ver.2.0', '{"name_zh":"虎式坦克","brand":"TAMIYA","scale":"1/35"}',
  '', 'abc 123',
]

describe('chineseConverter', () => {
  it('轉換結果與整包 opencc-js 的 hk → cn 相同', () => {
    for (const text of SAMPLES) {
      expect(toSimplifiedChinese(text)).toBe(fullConverter(text))
    }
  })

  it('繁體轉成簡體', () => {
    expect(toSimplifiedChinese('鋼彈戰車')).toBe('钢弹战车')
  })

  it('簡體輸入維持不變', () => {
    expect(toSimplifiedChinese('钢弹战车')).toBe('钢弹战车')
  })
})
