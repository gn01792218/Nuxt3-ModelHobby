import { useMyModelStore } from "~/store/useMyModelStore"
import useApiBase from "./api/useApiBase"
import { adjustFavoriteCount, favoriteCount, isFavoritedIn, toggleFavoriteId, type FavoriteToggleResult } from "~/utils/favorite"
import type { Model } from "~/types/model"

// 用模組層級的 reactive Set 當作跨元件共用的鎖，同一個模型在請求完成前忽略重複點擊，避免回應順序不一致造成的競態
const pendingModelIds = reactive(new Set<number>())
// 同一個登入者的「我的收藏」只抓一次：很多張卡片同時掛載時共用同一個請求
let myFavoritesRequest: { userId: string, promise: Promise<void> } | null = null

export default () => {
  const { user } = useUser()
  const { fetchApiBase } = useApiBase()
  const { updateModelFavoriteCount } = useMyModelStore()
  const route = useRoute()
  const { myFavoriteIds, myFavoritesUserId, myFavoritesReady } = useMyFavoriteIds()

  async function ensureMyFavorites() {
    if (!import.meta.client) return
    const userId = user.value?.id
    if (!userId || myFavoritesUserId.value === userId) return
    if (myFavoritesRequest?.userId === userId) return await myFavoritesRequest.promise
    const promise = (async () => {
      const ids = await fetchApiBase('/api/favorites/mine', 'get', undefined, undefined, { silentError: true }) as number[] | null
      //回來時已換帳號就丟掉；失敗時不記帳號，下次再試
      if (user.value?.id !== userId || !ids) return
      myFavoriteIds.value = ids
      myFavoritesUserId.value = userId
    })()
    myFavoritesRequest = { userId, promise }
    try {
      await promise
    } finally {
      if (myFavoritesRequest?.promise === promise) myFavoritesRequest = null
    }
  }

  // 有用到收藏狀態的元件掛載時與登入者改變時載入
  if (import.meta.client && getCurrentInstance()) {
    onMounted(ensureMyFavorites)
    watch(() => user.value?.id, ensureMyFavorites)
  }

  function isFavoritedByMe(model: Pick<Model, 'id'>) {
    return myFavoritesReady.value && isFavoritedIn(model.id, myFavoriteIds.value)
  }

  function isPending(model: Model) {
    return pendingModelIds.has(model.id)
  }

  async function toggleFavorite(model: Model) {
    if (!user.value) {
      //帶上目前頁面，登入後跳回原本的商品/展示頁
      navigateTo(getLoginRoute(route.fullPath))
      return
    }
    if (pendingModelIds.has(model.id)) return
    // 還不知道自己收藏了哪些時先載入，避免把已收藏的當成未收藏再收藏一次
    pendingModelIds.add(model.id)
    try {
      await ensureMyFavorites()
      if (!myFavoritesReady.value) return

      const previousCount = favoriteCount(model)
      const wasFavorited = isFavoritedByMe(model)

      // 樂觀更新：先假設成功讓畫面立刻反應，不等 API 回應
      myFavoriteIds.value = toggleFavoriteId(myFavoriteIds.value, model.id, !wasFavorited)
      updateModelFavoriteCount(model.id, adjustFavoriteCount(previousCount, !wasFavorited))

      const method = wasFavorited ? 'delete' : 'post'
      const result = await fetchApiBase(`/api/favorites/${model.id}`, method) as FavoriteToggleResult | null
      // 用伺服器實際結果覆蓋；若請求失敗（result 為 null）則復原成點擊前的狀態
      myFavoriteIds.value = toggleFavoriteId(myFavoriteIds.value, model.id, result ? result.favorited : wasFavorited)
      updateModelFavoriteCount(model.id, result ? result.favoriteCount : previousCount)
    } finally {
      pendingModelIds.delete(model.id)
    }
  }

  return {
    //data
    myFavoritesReady,
    //methods
    favoriteCount,
    isFavoritedByMe,
    isPending,
    toggleFavorite,
    ensureMyFavorites
  }
}
