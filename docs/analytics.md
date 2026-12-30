# 瀏覽統計

自建計次，資料存在自己的資料庫（不用第三方分析服務），結果只給站長看。

## 計次規則
- 前台公開頁面每次顯示完成，由 [plugins/page-view.client.ts](../plugins/page-view.client.ts) 送一次 `POST /api/analytics/view`（只帶頁面路徑）；同一頁只改網址參數（篩選、分頁）不重複計；不等計次結果，避免拖慢換頁。
- 加入購物車由 [composables/useViewTracking.ts](../composables/useViewTracking.ts) 的 `trackCartAdd` 送出（購物車只存在訪客瀏覽器，伺服器原本沒有紀錄）；加入購物車的入口是 [composables/useAddToCart.ts](../composables/useAddToCart.ts) 與加購清單 [components/Shop/AddOn/OfferList.vue](../components/Shop/AddOn/OfferList.vue)，新增其他加入購物車的地方要一起呼叫。
- 不計次：站長登入時、自動化瀏覽器（`navigator.webdriver`）（判斷在 `useViewTracking`）、後台/會員/購物車/登入相關頁面（[utils/pageView.ts](../utils/pageView.ts) 的 `isTrackablePath`，新增不該計次的頁面改這裡）、搜尋引擎與社群預覽等機器人（server 依 User-Agent 判斷，`isBotUserAgent`）。
- 全站：瀏覽次數每開一頁算一次；訪客同一個瀏覽器一天只算一次。
- 頁面類型：由 server 從路徑判斷（`classifyPagePath`），分首頁、商店、商品頁合計、作品展示頁合計、創作者列表、各創作者頻道（存頻道 id，代稱改了也不會分成兩筆；查不到的頻道算其他頁面）、其他頁面；每開一頁算一次。新增公開頁面要分開統計時改 `classifyPagePath` 與 `PAGE_TYPE_LABELS`。
- 單項：商品頁 `/shop/[id]` 算商品、作品展示頁 `/Gallery/[id]` 算模型（`getViewItemFromPath`），加入購物車算該商品，同一訪客每天各只算一次；同模型的多種塗裝共用一個數字；對象不存在時不計。
- 訪客來源：每次從外部進到網站算一次到訪（同一個分頁只算一次，重新整理與站內換頁不算），在進站第一頁讀取、跟著第一個要計次的頁面送出（`readLandingSource`）。瀏覽器只送來源網站的網域或連結上的 `utm_source` 標記，不送完整來源網址；server 用 `classifySource` 歸類：標記優先，其次依網域歸成 Google、其他搜尋引擎、蝦皮、Facebook、Instagram、Threads、LINE、YouTube，清單外的網站記網域（`site:<網域>`），沒有來源算直接進入；從本站其他分頁開過來的不算。清單外的網站與標記每天最多分開記 `MAX_DAILY_CUSTOM_SOURCES` 種，超過的併入「其他」，避免被灌入大量垃圾網域。新增來源分類改 `SOURCE_LABELS` 與網域規則。
- 每日一律以台灣時間切日（`getTaipeiDateKey`）。

## 訪客辨識與資料保存
- 訪客代碼是瀏覽器端隨機產生、存在 localStorage 的匿名代碼（是否已記過到訪來源存在 sessionStorage），換裝置、換瀏覽器或清除瀏覽資料就是新訪客；隱私權政策（[pages/privacy.vue](../pages/privacy.vue)）已說明。
- 資料表（[prisma/sql/page-views.sql](../prisma/sql/page-views.sql)），彙總資料永久保留：
  - `SiteViewDaily`：全站每日瀏覽與訪客。
  - `SourceVisitDaily`：訪客來源每日到訪次數（`source` 為分類代碼、`site:<網域>` 或 `utm:<標記>`，`getSourceLabel` 轉顯示名稱）。
  - `PageViewDaily`：頁面類型每日瀏覽（`page` 為類型代碼或 `creator:<頻道 id>`，`parsePageKey` 解析）。
  - `ItemViewDaily`：單項每日人次，`kind` 為 `listing`（商品瀏覽）、`model`（作品瀏覽）、`listing-cart`（商品加入購物車，`CART_ADD_KIND`）。
  - `ViewDedupe`：去重用的當日紀錄，存「日期＋訪客代碼」的雜湊（跨日無法串連），每次計次順便刪掉前一天以前的資料。
- 不存 IP 與 User-Agent；IP 只在記憶體做頻率限制。
- 每次計次在一個 SQL 指令內完成（[server/utils/pageView.ts](../server/utils/pageView.ts) 的 `recordPageView`、`recordCartAdd`），寫入失敗只記伺服器 log，不影響瀏覽與購物。

## 後台顯示
- 「瀏覽統計」頁 [pages/User/MyModel/Analytics.vue](../pages/User/MyModel/Analytics.vue)，三個區塊的期間都同步到網址：
  - 摘要：今日訪客、今日瀏覽（附昨天全天的數字當參考，今天沒過完不算百分比）、累計瀏覽。
  - 每日趨勢：近 7／30／90 天趨勢圖（[components/Analytics/TrendChart.vue](../components/Analytics/TrendChart.vue)，可展開每日數字表格），期間合計瀏覽與日均訪客附比前期增減。
  - 熱門排行：近 7／30 天或全部期間的頁面類型、商品、作品（前 10 名，商品與作品附縮圖），每項附比前期增減。
  - 訪客來源：各來源的到訪次數與比前期增減，旁邊是產生帶來源標記分享連結的小工具（[components/Analytics/ShareLinkTool.vue](../components/Analytics/ShareLinkTool.vue)，`buildTaggedShareUrl`）；LINE、Instagram 等 App 開連結常不帶來源，分享時用帶標記的連結才能正確歸類。
  - 前台的分享按鈕（[components/ShareButton.vue](../components/ShareButton.vue)）會自動帶標記：選 LINE／Facebook／Threads 帶對應平台，系統分享面板與複製連結無法得知平台，帶 `share`（固定分類「分享按鈕」，不佔每日自訂標記名額）。Facebook 會把貼文連結換成頁面的 `og:url`（不帶查詢字串的正式網址），標記不會保留，只能靠來源網域歸類；從 Facebook App 內開啟、沒帶來源時會算成直接進入。
  - 商品轉換：每件商品的瀏覽 → 加入購物車 → 下單 → 成交與成交率（成交 ÷ 瀏覽），上方是全部商品的漏斗總覽；有人加入購物車卻沒人下單的商品會標出來（[components/Analytics/ConversionTable.vue](../components/Analytics/ConversionTable.vue)，手機版改成小卡條列）。
- 比前期增減一律跟前一段同樣天數的期間比（`getPreviousRange`、`getChangePercent`），用 [components/Analytics/ChangeBadge.vue](../components/Analytics/ChangeBadge.vue) 顯示（箭頭＋百分比，前期為 0 顯示「新」，期間為全部時不顯示）。
- 下單是期間內建立、含該商品的訂單筆數（含之後取消的）；成交是其中狀態為已確認入帳（[utils/order.ts](../utils/order.ts) 的 `PAID_ORDER_STATUSES`）的筆數；訂單依建立時間算期間，且只算開始統計之後的（期間為全部與卡片累計也一樣），跟瀏覽、加入購物車同一個基準，轉換率才不會超過 100%。
- 「加了購物車沒下單」的判斷用 `hasCartWithoutOrder`、標籤用 [components/Analytics/CartNoOrderBadge.vue](../components/Analytics/CartNoOrderBadge.vue)；統計頁上的商品連結用 `getListingStatsLink`（上架中連前台商品頁，下架或售完連後台模型頁）。
- 賣場管理的商品卡片、我的模型卡片、模型詳細頁的基本資料顯示累計與近 7 天瀏覽次數，商品卡片另外顯示累計的加入購物車、下單、成交，有人加入購物車卻沒人下單時標出來，用 [components/ViewCountBadge.vue](../components/ViewCountBadge.vue)（文字顏色由呼叫端依底色指定）；同一類數字由 [composables/useItemViewCounts.ts](../composables/useItemViewCounts.ts) 一次抓回、所有卡片共用，頁面在進入時呼叫 `load` 取最新數字。
- 商品、模型或創作者頻道刪除後統計照樣保留，排行與轉換表查不到名稱就不列出。

## API 與權限
- `POST /api/analytics/view`、`POST /api/analytics/cart`：公開、不用登入；body 經 `parseViewBody`／`parseCartAddBody` 白名單檢查（訪客代碼格式、站內路徑限長度、商品 id 為正整數、來源標記只收英數字與 `_`/`-`、來源網域只收網域格式，`readSourceInput`），格式不對或機器人一律回成功但不記錄；兩支共用 [server/utils/analyticsRequest.ts](../server/utils/analyticsRequest.ts) 的 `handleAnalyticsWrite`：先略過機器人，再依來源 IP 限制頻率（`PAGE_VIEW_RATE_LIMIT`，兩支合併計算，上限放寬到多人共用 IP 也不會漏算），新增計次 API 時沿用；不在公開快取清除路徑內，計次不會清快取。
- `GET /api/admin/analytics/summary`、`/top`、`/sources`、`/conversion`、`/item-views`：限站長、`Cache-Control: no-store`；瀏覽次數與轉換數字不在任何公開 API 或 SSR 輸出。
