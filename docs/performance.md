# 效能規則與優化建議

## 現行規則
- 資料庫在東京（Supabase `ap-northeast-1`）；效能的關鍵是減少資料庫往返次數，不是資料量。
- 同一支 API 有多個彼此不相依的查詢時用 `prisma.$transaction([...])` 批次送出（見 CLAUDE.md「API 呼叫方式」）。
- Prisma 開啟 `relationJoins`（[prisma/schema.prisma](../prisma/schema.prisma)），`include` 的關聯預設用 JOIN 一次查完；不要改回 `relationLoadStrategy: "query"`，也不要在迴圈裡逐筆查詢。
- `DATABASE_URL` 設 `connection_limit=1`，同一時間只有一條資料庫連線，查詢會排隊；同一頁不要發出重複的查詢（同 key 的 `useFetchApi` 用 `dedupe: 'defer'`，見 CLAUDE.md「API 呼叫方式」），否則容易超過 10 秒的連線池等待時間而報 `P2024`。
- 同一頁需要多支 API 時不要依序等待；不急著顯示的資料（例如商品頁「更多商品」）用 `lazy` 不擋換頁。

## 全站模型清單
- [app.vue](../app.vue) 在每一頁載入公開模型清單 `GET /api/myModels`，會寫進每一頁的 SSR 原始碼，要維持精簡：
  - 只帶前台會用到的模型（有完成照、有上架中商品、有人收藏）與卡片/篩選/排行/搜尋用的欄位（[server/utils/myModel.ts](../server/utils/myModel.ts) 的 `publicModelListWhere`、`publicModelListSelect`）。
  - 完成描述、過程照、尺寸等只有展示頁要用的資料走單筆 API `GET /api/myModels/public/[id]`（見 [gallery-detail.md](gallery-detail.md)），不要加回清單。
  - 站長登入後在瀏覽器端改載完整清單（`/api/myModels/admin`），後台畫面載入前用 [components/OwnerDataGate.vue](../components/OwnerDataGate.vue) 顯示骨架。
  - 完整清單約 670 筆、gzip 後約 150 KB，從台灣查詢約 0.4～0.7 秒；完成資訊的描述與過程照只佔約 3%，瘦身效益低，不需要拆欄位。
- 渲染不需要模型清單的頁面（`/shop` 底下）與後台頁面（`isOwnerOnlyPath`，用的是瀏覽器端的站長完整版）改在瀏覽器端載入（`fetchALlModels` 的 `server` 參數），不擋頁面渲染。新增大型頁面區塊時，先確認是否真的需要模型清單，能用頁面自己的 API 就不要依賴它。

## 公開資料快取
- 對所有訪客相同的公開資料（模型清單、單一模型詳細資料、全部上架商品、品牌／比例／題材清單）用 [server/utils/publicCache.ts](../server/utils/publicCache.ts) 的 `getCachedPublicData` 快取；正式站存 Netlify Blobs（綁定部署、強一致讀取），本機開發存記憶體（[nuxt.config.ts](../nuxt.config.ts) 的 `nitro.storage`/`devStorage`）。
- 寫入 API 成功後在回應送出前清掉公開快取（[server/plugins/publicCacheInvalidation.ts](../server/plugins/publicCacheInvalidation.ts)），哪些路徑會觸發由 [utils/publicCachePolicy.ts](../utils/publicCachePolicy.ts) 判斷；新的寫入 API 放在 `/api/myModels`、`/api/shop`、`/api/favorites`、`/api/model-options` 底下就會自動清除，放在其他路徑且會影響公開資料時要把路徑加進去；放在這些路徑底下、但確定與公開資料無關的站長專用寫入（例如蝦皮範本）加進排除清單，避免無謂清快取。一般會員就能寫入、只影響少數快取的路徑（收藏只清 `models` 與 `model:<id>`）在 `getPublicCacheKeysToClear` 回傳要清的 key，其餘一律全部清；新增這類開放會員寫入的 API 時比照只清相關的 key，避免會員連續操作就讓全站快取失效。
- 快取另有一小時的最長存活時間，只是避免清除與重新寫入交錯時留下舊資料，不要拿來取代寫入後清除。
- 查無資料（`null`）不寫入快取；快取讀寫失敗時退回直接查資料庫，不讓快取問題擋住頁面。
- Netlify Blobs 只有 Functions 2.0（`netlify` preset）才會自動連線，[nuxt.config.ts](../nuxt.config.ts) 的 `compatibilityDate` 不要改回 `2024-05-07` 以前（會變成 Lambda 模式的 `netlify-legacy`，快取每次都失敗）。
- 只能快取公開資料，資安限制見 [security.md](security.md)。

## 長列表分批顯示
- 一次會有幾十張以上卡片的列表（前台與後台都算，後台範例：[components/MyModel/CardGroup.vue](../components/MyModel/CardGroup.vue)）用 [composables/useIncrementalList.ts](../composables/useIncrementalList.ts) 分批顯示（SSR 只輸出第一批），列表最後放 [components/LoadMoreTrigger.vue](../components/LoadMoreTrigger.vue) 捲到底自動載入下一批；範例：[pages/index.vue](../pages/index.vue)。
- `resetOn` 只放篩選、排序等條件，不要放清單本身（收藏數變動也會產生新陣列，會把已載入的卡片收回去）。

## 優化建議（尚未實作）
- **連線池額外往返**：`DATABASE_URL` 走 Supabase 交易模式連線池（`pgbouncer=true`），Prisma 每次查詢會多出 `BEGIN`/`DEALLOCATE ALL`/`COMMIT` 等往返；改用 session 模式或 Prisma Accelerate 可減少（從台灣本機實測單次查詢 0.78 秒 → 0.30 秒），但 serverless 下有連線數上限的風險，目前維持交易模式。
- **快取未命中時仍慢**：新部署或寫入後第一位訪客仍要等完整的資料庫查詢；確認 Netlify Functions 區域與資料庫同在東京，或在寫入後主動重建快取。
