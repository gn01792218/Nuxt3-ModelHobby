import type { Model } from "~/types/model"

// 收藏/取消收藏 API 的回傳：只有目前狀態與收藏數，不含其他收藏者
export interface FavoriteToggleResult {
  favorited: boolean
  favoriteCount: number
}

export function favoriteCount(model: Pick<Model, 'favoriteCount'>) {
  return model.favoriteCount ?? 0
}

// 登入者自己收藏的模型 id（GET /api/favorites/mine）裡有沒有這個模型
export function isFavoritedIn(modelId: number, myFavoriteIds: readonly number[]) {
  return myFavoriteIds.includes(modelId)
}

// 樂觀更新用：收藏數加減 1，不會變成負數
export function adjustFavoriteCount(count: number, favorited: boolean) {
  return Math.max(0, count + (favorited ? 1 : -1))
}

// 我的收藏 id 清單加入/移除一個模型，回傳新陣列
export function toggleFavoriteId(ids: readonly number[], modelId: number, favorited: boolean): number[] {
  const rest = ids.filter(id => id !== modelId)
  return favorited ? [...rest, modelId] : rest
}

export interface FavoriteCategory {
  key: string
  label: string
  items: Model[]
}

// models 需先依收藏數排序過，這裡只依 type 分組並各取前 limit 筆，不重新排序
export function groupMostFavoritedByType(models: Model[], types: string[], limit = 10): FavoriteCategory[] {
  return types
    .map((type) => ({
      key: type,
      label: `人氣${type}`,
      items: models.filter((model) => model.type === type).slice(0, limit)
    }))
    .filter((category) => category.items.length > 0)
}
