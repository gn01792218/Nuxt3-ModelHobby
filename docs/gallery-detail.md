# 展示頁（Gallery Detail）

- 路由：`pages/Gallery/[modelId].vue`，資料來自單筆公開 API `GET /api/myModels/public/[id]`（`usePublicModel`，含完成描述等不在全站清單裡的欄位，走公開快取）；資料抓到前先用全站清單 `allModelList` 裡的同一筆顯示（清單的完成作品只有第一張完成照，完整相簿等單筆資料），收藏數以 store 為準（`FavoriteButton` 更新的是 store），清單裡沒有的模型抓到後補進 store。
- 找不到模型時顯示提示與回首頁按鈕，SSR 回 404 狀態碼；標題、描述與分享預覽圖用 `usePageSeo`（規則見 [seo.md](seo.md)）。
- 標題下方的模型資訊標籤（品牌、比例、類型、題材）用 [utils/modelShowcase.ts](../utils/modelShowcase.ts) 的 `getModelInfoTags`，點了連到首頁 `/?{篩選}#explore`；首頁不提供篩選的類型（`SHOWCASE_EXCLUDED_TYPES`，與首頁 `excludeTypeOptions` 共用）只顯示不連結。
- 每個塗裝是一張卡片 [components/MyModel/FinishInfoSection.vue](../components/MyModel/FinishInfoSection.vue)：標題列下方描述、照片上下排列，描述置中限制最寬 40 字並用 `ExpandableContent` 收合過長內容，沒有描述（`isBlankRichText`）時只顯示照片。兩個以上塗裝時標題下方列出跳轉按鈕（錨點 `#finish-完成資訊id`，商品頁也用這個錨點）。
- 頁面底部「探索更多」依 `type`/`brand`/`scale` 三個條件各自從其他已完成模型（`allfinishedModels`，排除自己）隨機抽 12 筆，在展示頁內計算，實際篩選＋洗牌邏輯在 [utils/relatedModels.ts](../utils/relatedModels.ts) 的 `pickRelatedModels`（純函式，依傳入的種子用 `seededPick` 洗牌）；種子用 `useState` 包 `createRandomSeed` 產生（伺服器產生、隨頁面傳到瀏覽器），SSR 與水合結果一致、每次開頁不同，三排各用不同的種子偏移。
- 候選清單會先用 [utils/modelShowcase.ts](../utils/modelShowcase.ts) 的 `isShowcaseReady` 排除沒有完成圖片（`finish_infos[0].gallery`）或沒有完成時間（`finish_infos[0].finished_date`）的模型，避免卡牌顯示不完整；`useMyModel.ts` 的 `showcaseReadyModels` 就是這個過濾後的清單，首頁「探索更多模型創作」（見 [model-filter.md](model-filter.md)）也共用同一份，不要各自重新 `.filter()`。`useMyModelStore` 的 `favoritedFinishedModels`/`latestFinishedModels` 只共用其中「有無完成圖片」的 `hasFinishedGallery`，不要求完成時間。
- 三排卡片沿用 [components/MyModel/GalleryCard.vue](../components/MyModel/GalleryCard.vue)（即首頁「探索更多模型創作」用的同一顆卡片），不要另外做一顆展示頁專用卡片。
- 之後若有其他地方需要「依某欄位找同類其他項目、隨機抽 N 筆」，優先沿用 [utils/seededRandom.ts](../utils/seededRandom.ts) 的 `seededPick` 或 `pickRelatedModels`，不要重新寫一份洗牌邏輯，也不要在 SSR 會輸出的畫面直接用 `Math.random()`。
- 模型沒有任何完成照片時（`hasFinishedGallery` 為 false，例如從商品頁收藏的未組裝模型），展示頁改顯示模型主圖（沒有主圖就不顯示）與引導區：有販售中商品時顯示「此為組裝模型，可以前往選購」並連到最低價商品（`useSaleListings`）；沒有販售時顯示「目前沒有販售」，提供「逛逛其他商品」（`/shop`）與「聯絡賣家詢問」（`ShopContactSellerModal`）。
- 有完成照片時，有販售中商品顯示「此模型販售中」按鈕；沒有販售時在同一個位置改放「聯絡賣家詢問是否能購買」。
- 兩種情況的詢問按鈕都用同一個判斷 `canInquire`：上架清單已取得（`useSaleListings` 的 `saleListingsLoaded`）且沒有販售中商品、單筆公開資料已取得，且不是所有購買紀錄都已賣出（`isAllInStatus`，手上沒有就不讓人問）；購買紀錄狀態只在單筆公開資料裡，抓到前不顯示。
