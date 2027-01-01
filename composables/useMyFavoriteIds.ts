// 登入者自己收藏的模型 id（GET /api/favorites/mine）的共用狀態：只在瀏覽器端由 useFavorite 載入；
// 記下是哪個帳號的，換帳號或登出時 ready 變回 false，不沿用上一個帳號的收藏
export default () => {
  const { user } = useUser()
  const myFavoriteIds = useState<number[]>('my-favorite-ids', () => [])
  const myFavoritesUserId = useState<string | null>('my-favorite-ids-user', () => null)
  const myFavoritesReady = computed(() => !!user.value && myFavoritesUserId.value === user.value.id)
  return { myFavoriteIds, myFavoritesUserId, myFavoritesReady }
}
