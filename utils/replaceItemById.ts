// 依 id 找到陣列中的項目並整筆替換；找不到則不動
export function replaceItemById<T extends { id: number }>(list: T[] | undefined, item: T): void {
  const index = list?.findIndex(target => target.id === item.id)
  if (!list || index === undefined || index < 0) return
  list[index] = item
}

// 依 id 整筆替換，找不到就加到最後（例如賣出商品後同步原購買紀錄與拆出的新紀錄）
export function upsertItemsById<T extends { id: number }>(list: T[] | undefined, items: T[]): void {
  if (!list) return
  for (const item of items) {
    const index = list.findIndex(target => target.id === item.id)
    if (index >= 0) list[index] = item
    else list.push(item)
  }
}
