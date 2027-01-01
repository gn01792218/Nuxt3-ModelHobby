# 效能規則與優化建議

## 現行規則
- 資料庫在東京（Supabase `ap-northeast-1`）；效能的關鍵是減少資料庫往返次數，不是資料量。
- 同一支 API 有多個彼此不相依的查詢時用 `prisma.$transaction([...])` 批次送出（見 CLAUDE.md「API 呼叫方式」）。
- Prisma 開啟 `relationJoins`（[prisma/schema.prisma](../prisma/schema.prisma)），`include` 的關聯預設用 JOIN 一次查完；不要改回 `relationLoadStrategy: "query"`，也不要在迴圈裡逐筆查詢。
- 本機 `DATABASE_URL` 設 `connection_limit=5`（交易模式連線池承受得起），設成 1 時同一頁的所有請求會排同一條隊；連線數仍有限，同一頁不要發出重複的查詢（同 key 的 `useFetchApi` 用 `dedupe: 'defer'`，見 CLAUDE.md「API 呼叫方式」），否則容易超過 10 秒的連線池等待時間而報 `P2024`。
- 同一頁需要多支 API 時不要依序等待；不急著顯示的資料（例如商品頁「更多商品」）用 `lazy` 不擋換頁。
- 頁面一打開就要同時載入好幾份、且含需登入資料的情況（例如結帳頁），合併成一支頁面專用 API：登入驗證只做一次，公開的部分呼叫原本公開 API 用的 server 函式（沿用同樣的欄位過濾與公開快取，不要重寫），依登入者的讀取併進同一個 `$transaction`；原本的單支 API 還有其他地方用就保留，兩邊共用同一個 server 函式。範例：`GET /api/shop/checkout-data`（[server/utils/checkout.ts](../server/utils/checkout.ts)）、頁首頭像選單的 `GET /api/me/summary`（[members.md](members.md)「頭像選單會員摘要」，每個查詢拆成「回傳查詢」與「組回應」兩段讓摘要併進自己的交易）。
- 每支需要登入的 API 都要向 Supabase 驗證一次 token（`getUser`，一趟網路往返）；同一請求內用 `getRequestUser` 共用結果，不要重複驗證（見 [security.md](security.md)「權限與身分」）。SSR 頁面的站長判斷直接沿用 `@nuxtjs/supabase` server plugin 驗證過的登入者，不另外打 `/api/auth/owner`。
- 列表 API 只回列表畫面用得到的欄位（例如公開商品列表不帶富文本描述），長篇內容留給明細 API；要在列表顯示新欄位時才加進列表的 `select`。
- 首頁、商店等常去的列表頁，瀏覽器端換頁時在短時間內沿用已抓過的列表（公開商品列表見 [shop.md](shop.md)），會影響資料的操作成功後讓快取失效；會因資料過舊出錯的畫面（購物車、結帳、明細）一律重抓。

## 全站模型清單
- 公開模型清單 `GET /api/myModels` 只在畫面要用它渲染的頁面 SSR 載入（首頁、作品展示頁、創作者列表與頻道頁，[utils/modelListRoute.ts](../utils/modelListRoute.ts) 的 `needsModelListOnServer`，由 [app.vue](../app.vue) 判斷），會寫進這些頁面的 SSR 原始碼，要維持精簡：
  - 只帶前台會用到的模型（有完成照、有上架中商品、有人收藏）與卡片/篩選/排行/搜尋用的欄位（[server/utils/myModel.ts](../server/utils/myModel.ts) 的 `publicModelListWhere`、`publicModelListSelect`）。
  - 每筆完成作品只留第一張完成照（[utils/publicModelList.ts](../utils/publicModelList.ts) 的 `toPublicModelListItem`）：卡片、輪播、分享圖只用 `gallery[0]`，作者頻道只看有沒有完成照；要完整相簿或完成照張數時用單筆 API，不要把整份 `gallery` 加回清單。
  - 收藏只回收藏數 `favoriteCount`，登入者自己的收藏另外抓（見 [favorites.md](favorites.md)）。
  - 完成描述、過程照、尺寸等只有展示頁要用的資料走單筆 API `GET /api/myModels/public/[id]`（見 [gallery-detail.md](gallery-detail.md)），不要加回清單。
  - 站長在瀏覽器端一律改載完整清單（`/api/myModels/admin`），後台畫面載入前用 [components/OwnerDataGate.vue](../components/OwnerDataGate.vue) 顯示骨架。
- 其他頁面（商店、登入、條款、節慶禮、訂單、會員頁等）不在 SSR 抓；要用清單的元件在瀏覽器端需要時呼叫 [composables/useFetchMyModels.ts](../composables/useFetchMyModels.ts) 的 `ensureModelList`（已載入或正在載入就不重抓，站長不動作）：頁首搜尋在聚焦搜尋框時開始抓、搜尋時等它載完（[components/SearchBar.vue](../components/SearchBar.vue) 的 `prepare`），商品頁收藏按鈕與我的收藏頁在掛載時抓；瀏覽器端換頁到需要清單的頁面時由 app.vue 補抓。清單還沒載入時用 `modelListLoaded` 顯示載入中，不要顯示「沒有資料」（範例：[pages/creator/[slug].vue](../pages/creator/[slug].vue)）。
- 新增頁面要用清單渲染且需要 SSR 時，把路徑加進 `needsModelListOnServer`；只在互動後才用到的，改呼叫 `ensureModelList`。新增大型頁面區塊時先確認是否真的需要模型清單，能用頁面自己的 API 就不要依賴它。

## 公開資料快取
- 對所有訪客相同的公開資料（模型清單、單一模型詳細資料、全部上架商品、品牌／比例／題材清單）用 [server/utils/publicCache.ts](../server/utils/publicCache.ts) 的 `getCachedPublicData` 快取；正式站存 Netlify Blobs（綁定部署、強一致讀取），本機開發存記憶體（[nuxt.config.ts](../nuxt.config.ts) 的 `nitro.storage`/`devStorage`）。
- 前台最常打的列表類公開 GET（模型清單、網站設定、品牌／比例／題材、創作者、商品列表、數位套件列表、洞洞樂紅點狀態）另外加 Netlify CDN 快取：handler 在資料抓成功後呼叫 [server/utils/cdnCache.ts](../server/utils/cdnCache.ts) 的 `withPublicCdnCache`，只有 [utils/cdnCachePolicy.ts](../utils/cdnCachePolicy.ts) 白名單 `CDN_CACHE_ROUTES` 內的路徑會加標頭（CDN 快取 60 秒、過期後 300 秒內先回舊資料並背景更新、`durable` 讓各節點共用；瀏覽器不快取）。Netlify 函式回應預設依完整 query 分快取，所以每支都會帶 `Netlify-Vary`：有 query 的路徑在 `CDN_VARY_QUERY` 列出會影響內容的參數（商品列表的 `modelId`），其餘路徑用 `CDN_IGNORE_QUERY_KEY` 忽略所有 query，避免亂加參數繞過快取直接打資料庫。資安限制見 [security.md](security.md)。
- 白名單的 tag 與公開快取的 key 同名：`clearPublicCache`／`clearPublicCacheKeys` 清 Blobs 時一併依 tag 呼叫 Netlify 清除 API（`purgeCdnCache`，只在有 `NETLIFY_PURGE_API_TOKEN` 的 Netlify 環境執行，失敗只記 log）；新增白名單時 tag 用對應資料的公開快取 key，寫入後才會一起清。
- 寫入 API 成功後在回應送出前清掉公開快取（[server/plugins/publicCacheInvalidation.ts](../server/plugins/publicCacheInvalidation.ts)），哪些路徑會觸發由 [utils/publicCachePolicy.ts](../utils/publicCachePolicy.ts) 判斷；新的寫入 API 放在 `/api/myModels`、`/api/shop`、`/api/favorites`、`/api/model-options` 底下就會自動清除，放在其他路徑且會影響公開資料時要把路徑加進去；放在這些路徑底下、但確定與公開資料無關的站長專用寫入（例如蝦皮範本）加進排除清單，避免無謂清快取。一般會員就能寫入、只影響少數快取的路徑（收藏只清 `models` 與 `model:<id>`）在 `getPublicCacheKeysToClear` 回傳要清的 key，其餘一律全部清；新增這類開放會員寫入的 API 時比照只清相關的 key，避免會員連續操作就讓全站快取失效。
- 快取另有一小時的最長存活時間，只是避免清除與重新寫入交錯時留下舊資料，不要拿來取代寫入後清除。
- 查無資料（`null`）不寫入快取；快取讀寫失敗時退回直接查資料庫，不讓快取問題擋住頁面。
- Netlify Blobs 只有 Functions 2.0（`netlify` preset）才會自動連線，[nuxt.config.ts](../nuxt.config.ts) 的 `compatibilityDate` 不要改回 `2024-05-07` 以前（會變成 Lambda 模式的 `netlify-legacy`，快取每次都失敗）。
- 只能快取公開資料，資安限制見 [security.md](security.md)。

## 長列表分批顯示
- 一次會有幾十張以上卡片的列表（前台與後台都算，後台範例：[components/MyModel/CardGroup.vue](../components/MyModel/CardGroup.vue)）用 [composables/useIncrementalList.ts](../composables/useIncrementalList.ts) 分批顯示（SSR 只輸出第一批），列表最後放 [components/LoadMoreTrigger.vue](../components/LoadMoreTrigger.vue) 捲到底自動載入下一批；範例：[pages/index.vue](../pages/index.vue)。
- `resetOn` 只放篩選、排序等條件，不要放清單本身（收藏數變動也會產生新陣列，會把已載入的卡片收回去）。

## 前端載入
- 全站 layout 會載入的套件要只引入用得到的部分；繁轉簡用 [utils/chineseConverter.ts](../utils/chineseConverter.ts) 的 `toSimplifiedChinese`（只載 opencc-js 的 hk→cn 字典、轉換器只建一次，約 26 KB gzip），不要改回 `import * as OpenCC from 'opencc-js'`（整包含簡轉繁大字典，約 470 KB gzip）。
- 卡片、頁首這類全站都會用到的 composable／util 不要連帶 import 上傳、壓縮、HTML 清洗等只有表單或特定頁面才用的程式，否則整串都會進全站主程式（entry chunk）：
  - 圖片公開網址用 [utils/imagePublicUrl.ts](../utils/imagePublicUrl.ts)（[composables/useMyModelImg.ts](../composables/useMyModelImg.ts) 直接用它，不呼叫 `useS3`／`useSupabase`）。
  - 圖片壓縮套件 browser-image-compression 在 [composables/useImageCompress.ts](../composables/useImageCompress.ts) 壓縮時才動態 `import()`，不要改回頂層 import。
  - sanitize-html 只由 [utils/sanitizeDescriptionHtml.ts](../utils/sanitizeDescriptionHtml.ts) 引入；富文本轉純文字、判斷空白用不依賴它的 [utils/richText.ts](../utils/richText.ts)，作者頻道的輸入檢查與完整資料轉換放 [utils/creatorInput.ts](../utils/creatorInput.ts)，卡片用的 [utils/creator.ts](../utils/creator.ts) 不 import 清洗。
  - 改動這類共用檔後用 `npx nuxi build` 看 entry chunk 大小，確認沒有把大型套件帶回去。
- `<NuxtImg>` 的 `loading` 只能逐個元件設定（`@nuxt/image` 沒有全站預設）：清單卡片、輪播的其他張、頁面下方的圖一律 `loading="lazy"`；首屏主圖（LCP，例如首頁橫幅第一張、輪播第一張、詳細頁主圖、頻道頁橫幅）不要懶載入，首頁橫幅第一張另外 `preload` 並 `fetchpriority="high"`，其餘張不要 preload。[components/ModelCoverImage.vue](../components/ModelCoverImage.vue) 預設懶載入，首屏主圖傳 `loading="eager"`。
- 在畫面產生前要抓資料的 plugin 用 `parallel: true`（範例：[plugins/model-options.ts](../plugins/model-options.ts)），不擋後面的 plugin；Nuxt 仍會等它完成才渲染頁面。

## 優化建議（尚未實作）
- **連線池額外往返**：`DATABASE_URL` 走 Supabase 交易模式連線池（`pgbouncer=true`），Prisma 每次查詢會多出 `BEGIN`/`DEALLOCATE ALL`/`COMMIT` 等往返；改用 session 模式或 Prisma Accelerate 可減少（從台灣本機實測單次查詢 0.78 秒 → 0.30 秒），但 serverless 下有連線數上限的風險，目前維持交易模式。
- **快取未命中時仍慢**：新部署或寫入後第一位訪客仍要等完整的資料庫查詢；確認 Netlify Functions 區域與資料庫同在東京，或在寫入後主動重建快取。
