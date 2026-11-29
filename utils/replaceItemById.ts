// 依 id 找到陣列中的項目並整筆替換；找不到則不動
export function replaceItemById<T extends { id: number }>(list: T[] | undefined, item: T): void {
  const index = list?.findIndex(target => target.id === item.id)
  if (!list || index === undefined || index < 0) return
  list[index] = item
}
