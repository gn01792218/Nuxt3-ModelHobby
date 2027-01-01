// 模型 API 回傳前的轉換（純函式，server 與測試共用）

type WithFavoriteCountSource = { _count?: { favorites?: number } | null }

// Prisma 的 _count.favorites 轉成 favoriteCount：API 只回收藏數，不回收藏者是誰
export function withFavoriteCount<T extends Record<string, unknown>>(model: T & WithFavoriteCountSource): Omit<T, '_count'> & { favoriteCount: number } {
  const { _count, ...rest } = model
  return { ...rest, favoriteCount: _count?.favorites ?? 0 }
}

// 全站模型清單的完成作品只留第一張完成照：卡片、輪播、分享圖只用 gallery[0]，作者頻道的作品判斷只看有沒有完成照；
// 完整相簿由展示頁的單筆 API 提供
export function keepFirstGalleryImage<T extends { gallery?: string[] | null }>(finishInfo: T): T {
  return { ...finishInfo, gallery: (finishInfo.gallery ?? []).slice(0, 1) }
}

export function toPublicModelListItem<T extends Record<string, unknown> & { finish_infos: { gallery?: string[] | null }[] }>(model: T & WithFavoriteCountSource) {
  const item = withFavoriteCount(model)
  return { ...item, finish_infos: model.finish_infos.map(keepFirstGalleryImage) }
}
