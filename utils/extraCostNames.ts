type ExtraCostNameSource = { purchase_infos?: { extraCosts?: { name: string }[] }[] }

// 追加金額名稱建議：從所有購買紀錄填過的名稱收集，依使用次數多到少（同次數依名稱），去頭尾空白、去重複，最多 limit 個
export function collectExtraCostNames(models: ExtraCostNameSource[], limit = 50) {
  const counts = new Map<string, number>()
  models.forEach(model => model.purchase_infos?.forEach(info => info.extraCosts?.forEach(cost => {
    const name = cost.name?.trim()
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1)
  })))
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-Hant'))
    .slice(0, limit)
    .map(([name]) => name)
}
