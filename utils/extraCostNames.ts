type NameSource = { name: string }
type PurchaseInfoNameSource = { extraCosts?: NameSource[], sellingFees?: NameSource[] }
type ModelNameSource = { purchase_infos?: PurchaseInfoNameSource[] }

// 從所有購買紀錄填過的名稱收集輸入建議，依使用次數多到少（同次數依名稱），去頭尾空白、去重複，最多 limit 個
function collectNames(models: ModelNameSource[], pick: (info: PurchaseInfoNameSource) => NameSource[] | undefined, limit: number) {
  const counts = new Map<string, number>()
  models.forEach(model => model.purchase_infos?.forEach(info => pick(info)?.forEach(row => {
    const name = row.name?.trim()
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1)
  })))
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-Hant'))
    .slice(0, limit)
    .map(([name]) => name)
}

// 追加金額名稱建議
export function collectExtraCostNames(models: ModelNameSource[], limit = 50) {
  return collectNames(models, info => info.extraCosts, limit)
}

// 賣出手續費名稱建議：填過的名稱在前，後面補上常見名稱（還沒填過時也有得選）
export const COMMON_SELLING_FEE_NAMES = ['成交手續費', '金流服務費', '運費']
export function collectSellingFeeNames(models: ModelNameSource[], limit = 50) {
  const used = collectNames(models, info => info.sellingFees, limit)
  return [...new Set([...used, ...COMMON_SELLING_FEE_NAMES])].slice(0, limit)
}
