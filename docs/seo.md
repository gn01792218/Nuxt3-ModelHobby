# SEO

- 網站名稱、全站預設描述、分享預覽圖、分頁圖示由後台「網站設定」決定（[site-settings.md](site-settings.md)），程式裡要用站名時讀 `useSiteSettings`，`SITE_NAME` 只是預設值；絕對網址、sitemap/robots 產生在 [utils/seo.ts](../utils/seo.ts)；網站正式網址取自 `runtimeConfig.public.siteUrl`（環境變數 `NUXT_PUBLIC_SITE_URL`，沒設時用 `https://hobby-time.netlify.app`），換網域時改環境變數，不要寫死在程式裡。
- 公開頁面設定標題、描述、分享預覽圖時用 [composables/usePageSeo.ts](../composables/usePageSeo.ts)：標題只傳頁面名稱（會自動接上「| 網站名稱」），沒傳的欄位沿用 [layouts/default.vue](../layouts/default.vue) 的全站預設；預覽圖要傳絕對網址（完成照、主圖用 `useMyModelImg` 產生）。範例：[pages/Gallery/[modelId].vue](../pages/Gallery/[modelId].vue)、[pages/shop/[listingId].vue](../pages/shop/[listingId].vue)。
- canonical、`og:url`、`og:site_name` 等全站共用標籤在 [app.vue](../app.vue) 統一設定：canonical 一律是不帶查詢字串的路徑，篩選參數不同的網址視為同一頁；頁面不要自己再加 canonical。
- `<html lang="zh-Hant">` 在 [nuxt.config.ts](../nuxt.config.ts) 的 `app.head` 設定。
- 詳細頁找不到資料時（模型、商品）SSR 要回 404 狀態碼：伺服器端等資料抓完後 `setResponseStatus`，不要只顯示「找不到」畫面卻回 200；做法見 [pages/Gallery/[modelId].vue](../pages/Gallery/[modelId].vue)。
- `sitemap.xml`（[server/routes/sitemap.xml.ts](../server/routes/sitemap.xml.ts)）列出固定公開頁面（`SITEMAP_STATIC_PATHS`）、有完成照的展示頁、上架中商品頁與作者頻道頁，資料來自公開快取；新增公開頁面時加進 `SITEMAP_STATIC_PATHS`。
- `robots.txt`（[server/routes/robots.txt.ts](../server/routes/robots.txt.ts)）禁止收錄會員/後台/登入頁面（`ROBOTS_DISALLOW_PATHS`），新增這類頁面時同步加進去。
- 首頁的 WebSite 結構化資料（JSON-LD）用 [utils/seo.ts](../utils/seo.ts) 的 `buildWebSiteJsonLd` 產生，名稱用網站設定的網站名稱、簡稱自動列入別名，舊品牌的其他寫法放 `SITE_ALTERNATE_NAMES`（搜尋不分英文大小寫，只差大小寫的寫法不用另列別名）；只放在 [pages/index.vue](../pages/index.vue)，其他頁面不要重複加。
- 每頁只放一個 `<h1>`；首頁的 `<h1>` 用 `sr-only` 隱藏（版面已有頁首站名），內容含網站名稱，不要拿掉。
- 公開詳細頁（商品頁、展示頁、創作者頻道頁）在標題旁放分享按鈕 [components/ShareButton.vue](../components/ShareButton.vue)，名稱用 `name` 傳入：支援系統分享的觸控裝置叫出分享面板（只傳內文與網址），其他裝置（含支援系統分享的桌機）顯示選單（複製名稱與連結、LINE、Facebook、Threads），系統分享失敗時提示改用選單；分享文字是「名稱 | 網站名稱」（展示頁、商品頁的名稱帶創作者，規則見 [creators.md](creators.md)），網址不帶查詢字串並自動加來源標記（規則見 [analytics.md](analytics.md)），平台分享網址在 [utils/share.ts](../utils/share.ts)。Facebook 不接受預填文字，名稱靠分享預覽（`og:title`）顯示，所以頁面一定要用 `usePageSeo` 設好標題。新增其他要分享的公開頁面時沿用同一個元件；要顯示成帶文字的按鈕（例如節慶禮領完後的「分享給朋友一起領」）時傳 `label`。
