import { ConverterFactory } from 'opencc-js/core'
import fromHk from 'opencc-js/from/hk'
import toCn from 'opencc-js/to/cn'

// 繁體（港台用字）轉簡體，給關鍵字搜尋統一字形用；等同 opencc-js 的 Converter({ from: 'hk', to: 'cn' })
// 只載入這個方向需要的字典（整包含簡轉繁的大字典），轉換器在模組載入時建一次，之後每次搜尋共用
const hkToCn = ConverterFactory(fromHk, toCn)

export function toSimplifiedChinese(text: string): string {
  return hkToCn(text)
}
