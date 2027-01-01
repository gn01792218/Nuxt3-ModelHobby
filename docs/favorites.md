# 收藏功能（Favorite）

- 開放「所有登入者」（不限 owner，見 [docs/model-permissions.md](model-permissions.md)）寫入的功能：`server/api/favorites/[modelId].post.ts`/`.delete.ts` 不呼叫 `requireOwner`，改用 `getRequestUser`（[server/utils/authUser.ts](../server/utils/authUser.ts)）解析登入者，userId 一律取自 token、不信任前端傳入值，並呼叫 `enforceFavoriteRateLimit` 限制頻率（超過回 429，前端樂觀更新會自動復原）；下單與買家訂單動作也比照這個模式（見 [shop.md](shop.md)），新增其他「一般會員可寫入」的 API 時同樣比照並加上頻率限制。
- 模型 API 只回收藏數 `favoriteCount`，不回收藏者是誰；登入者自己收藏的模型 id 走 `GET /api/favorites/mine`（[server/api/favorites/mine.get.ts](../server/api/favorites/mine.get.ts)，userId 取自 token、未登入回 401），存在 [composables/useMyFavoriteIds.ts](../composables/useMyFavoriteIds.ts) 的共用狀態（記下是哪個帳號的，換帳號或登出就不沿用）。收藏/取消收藏 API 只回 `{ favorited, favoriteCount }`（`FavoriteToggleResult`）。
- 收藏數量/是否收藏一律呼叫 [composables/useFavorite.ts](../composables/useFavorite.ts) 的 `favoriteCount`/`isFavoritedByMe`，不要自己讀 `favoriteCount` 或比對收藏 id；呼叫 `useFavorite` 的元件掛載時會在瀏覽器端自動載入我的收藏（同一帳號只抓一次、很多元件共用同一個請求），要等載完才能判斷的畫面用 `myFavoritesReady`（範例：[pages/User/WishList.vue](../pages/User/WishList.vue)）。
- `toggleFavorite` 用樂觀更新（先改我的收藏 id 與 store 的收藏數加減 1，再用 API 回傳的實際收藏數覆蓋，失敗才復原；還沒載入我的收藏時先載完再切換）並用模組層級的 `pendingModelIds` 鎖擋重複點擊；之後新增類似的即時互動時延用這個模式，不要每次都等 API 回應才更新畫面。
- 愛心顯示分兩種元件：可點擊收藏/取消收藏用 [components/FavoriteButton.vue](../components/FavoriteButton.vue)；純顯示、不能互動用 [components/FavoriteBadge.vue](../components/FavoriteBadge.vue)（`variant` 為 `heart` 預設或 `flame`）。首頁「熱門排行」等瀏覽情境只能用 `FavoriteBadge`，避免使用者在排行榜/輪播上誤觸收藏。
  - `flame` 變體代表「這是熱門項目」的排名徽章，跟「目前登入者是否收藏」無關，永遠是實心橘色（`i-heroicons-fire-solid`）；只有 `heart` 變體才依 `isFavoritedByMe` 切換實心/空心。
- 收藏的對象一律是模型；商品頁的收藏按鈕也是收藏對應模型，不另建商品收藏。資料來源不帶 `favoriteCount` 的頁面（例如商品 API 回傳的 model）要改用 store `allModelList` 中同 id 的模型餵給 `FavoriteButton`/`FavoriteBadge`。不在 SSR 載入全站清單的頁面（例如商品頁）掛載時呼叫 `ensureModelList`（見 [performance.md](performance.md)「全站模型清單」）。
- 依模型類型分組排行榜用 [utils/favorite.ts](../utils/favorite.ts) 的 `groupMostFavoritedByType`（純函式，輸入需為已排序好的清單）。
- `useMyModelStore` 的 `favoritedFinishedModels`/`mostFavoritedModels`/`latestFinishedModels`/`myFavoriteModels` 是收藏相關清單的來源，新增收藏相關畫面先看能不能沿用，不要在元件裡重新篩選 `allModelList`。
- 熱門排行的頁籤項目一律轉成 [utils/highlight.ts](../utils/highlight.ts) 的 `HighlightItem`（模型用 `modelToHighlightItem`、商品用 `listingToHighlightItem`），輪播卡牌 [components/Swiper/Favorites.vue](../components/Swiper/Favorites.vue) 與排行列只吃這個格式，代表圖用 `ModelCoverImage`、點擊導向 `to`；新增頁籤時比照轉換，不要讓輪播/排行列直接讀 `Model`。
- 「大家都想買」頁籤列出全部上架中且有剩餘數量的商品（與首頁出清中區塊共用 `useListings` 的 SSR 資料），依商品對應模型的收藏數排序（收藏數 0 也列、同數時新上架在前），收藏數取自 store 的 `allModelList`（商品 API 的模型不帶收藏）；排行列顯示售價、點擊到商品頁。
- 「大家都想買」的商品與其他頁籤中有上架中商品的模型，排行列與輪播卡牌都顯示軍風「出清中」緞帶 [components/SaleRibbon.vue](../components/SaleRibbon.vue)（卡牌用預設的 `corner` 斜掛右下角、排行列用 `chip`），點緞帶前往商品頁；連結由 `HighlightItem` 的 `saleTo` 帶入（商品一律帶自己的商品頁；模型沿用 `getSaleListing` 判斷），商品在排行列另外顯示售價。
- [components/Home/HighlightBoard.vue](../components/Home/HighlightBoard.vue) 的頁籤（`categories`）只決定候選名單（例如「最新創作」只從最近完成的作品裡選），實際顯示在輪播卡牌與排行榜的順序一律另外依收藏數（`sortedCategoryItems`）重新排序，不要直接用頁籤 `items` 原本的順序（例如「最新創作」原本是依完成日期排序）去餵輪播/排行榜。
- 排行榜（`rankingModels`）固定只取前 5 名，輪播卡牌（`carouselModels`）固定只取前 10 筆，兩者都從 `sortedCategoryItems` 各自 `slice`；候選名單再大也不整批餵給輪播，避免卡牌數量隨資料量無限增加。
