# 網站設定

## 資料
- 存在資料表 `SiteSetting`（全站一筆，id 固定為 1，建表 SQL：[prisma/sql/site-settings.sql](../prisma/sql/site-settings.sql)）；沒有資料時用 [utils/siteSetting.ts](../utils/siteSetting.ts) 的 `DEFAULT_SITE_SETTINGS`（與原本寫死的站名、頁首文字、描述相同）。
- 欄位、長度上限、檢查（`parseSiteSettingsInput`，前端送出前與 server 共用）、轉換（`toSiteSettings`）都在 [utils/siteSetting.ts](../utils/siteSetting.ts)，有測試。
- 全部是公開資料，不要在 `SiteSettings` 加只給站長看的欄位。
- 模幣設定（`coinImageUrl` 圖示、`coinRewardEnabled` 全站回饋開關、`coinRewardPercent` 全站回饋比例 0～`COIN_REWARD_PERCENT_MAX` 最多小數 2 位、`coinAnnouncementText` 回饋公告文字、`coinMaxUsePercent` 每筆最多折抵 0～100 的整數，比例留空存預設 1%／30%）也在這一筆，用途與計算見 [coin.md](coin.md)。
- 洞洞樂的開關與滿額條件（`pokeGameEnabled`、`pokeSpendPerChance`）也存在這一筆，但只從洞洞樂後台改（見 [poke-game.md](poke-game.md)），網站設定表單與 API 不帶這兩欄（`SiteSettingsInput`）。

## 前台套用
- 一律透過 [composables/useSiteSettings.ts](../composables/useSiteSettings.ts) 取得（固定 key、共用請求，抓不到時用預設值不跳通知），不要寫死站名或另外呼叫 API。
- 網站名稱：分頁標題（`usePageSeo` 自動接上）、`og:site_name`、首頁 `<h1>`、頁首連結的 `aria-label`、首頁 JSON-LD 的名稱（見 [seo.md](seo.md)）。
- 簡稱：通知信的寄件人名稱與主旨開頭（server 用 `getMailBrand` 讀，組信函式用 `mailBrand` 處理空值與控制字元，見 [shop.md](shop.md)「通知信」），也列入 JSON-LD 的別名。
- 模幣圖示一律用 `siteImages.coin`（沒上傳時是 `COIN_DEFAULT_IMAGE`），畫面上用 `CoinIcon`／`CoinAmount`，不要自己放 `<img>`。
- 資料庫存的圖片網址是 R2 上傳端點，顯示一律用 `useSiteSettings` 的 `siteImages`（或 `toSiteImageSrc`）轉成公開網址。
- 頁首品牌區用共用元件 [components/SiteBrand.vue](../components/SiteBrand.vue)（Logo＋主標前段＋粉紅重點段＋副標），頁首與後台預覽共用；有上傳 Logo 就取代預設的粉紅方塊圖示。
- 描述與分享預覽圖是 [layouts/default.vue](../layouts/default.vue) 的全站預設，各頁 `usePageSeo` 給了就覆蓋；分頁圖示在 [app.vue](../app.vue) 設定，沒上傳時用 `/favicon.ico`。
- 全站公告用 [components/SiteAnnouncement.vue](../components/SiteAnnouncement.vue)，放在固定頁首的最上方（往下捲也看得到），後台頁面不顯示；站長公告開啟、有文字且在顯示期間內才出現（`isAnnouncementVisible`，期間的日期換算沿用優惠券的 `toCouponPeriod`／`fromCouponPeriod`）。
  - 公告列輪播多則（`getActiveAnnouncementItems`，每則是 `AnnouncementItem`）：站長公告在前；全站回饋開啟且比例大於 0 時加上回饋公告（`toCoinAnnouncementItem`：文字 `coinAnnouncementText` 或依比例的預設文字、連到 `COIN_ANNOUNCEMENT_LINK`、按鈕 `COIN_ANNOUNCEMENT_BUTTON_TEXT`、黃色漸層配模幣圖示）。
  - 兩則以上每 `ANNOUNCEMENT_ROTATE_SECONDS` 秒換下一則，文字在跑馬燈時等跑完一輪（`MarqueeText` 的 `cycle` 事件）；滑鼠移入、鍵盤聚焦或減少動態效果時不自動換，右側有「下一則」按鈕可以手動切換。
  - 有連結時文字與右側膠囊按鈕是同一個連結，按鈕文字 `announcementButtonText`（最多 `ANNOUNCEMENT_BUTTON_TEXT_MAX_LENGTH` 字，空白顯示 `DEFAULT_ANNOUNCEMENT_BUTTON_TEXT`，用 `getAnnouncementButtonText` 取），沒有連結時存檔清空；按鈕固定在右側，不跟著跑馬燈移動。欄位 SQL：[prisma/sql/site-settings-announcement-button.sql](../prisma/sql/site-settings-announcement-button.sql)。
  - 固定一行：放得下置中，放不下改成跑馬燈（滑鼠移入、鍵盤聚焦時暫停），報讀只讀一次全文；一般樣式桃紅漸層、警示樣式黃色漸層，附流光與圖示輕晃；減少動態效果時不跑馬燈（改截斷）、不播動畫。
  - 關閉按鈕只關目前這一則：站長公告與回饋公告各自把識別碼（`getAnnouncementItemSignature`，文字＋連結）存在不同的 cookie，SSR 也讀得到；文字或連結改了會重新顯示（回饋公告用預設文字時，比例改了也會），只改期間或樣式不會。關閉狀態與要輪播的清單由 [composables/useAnnouncementDismissal.ts](../composables/useAnnouncementDismissal.ts) 的 `getShownItems` 全站共用，頁首量到實際高度前的預估佔位也依它加上公告那一行。
  - 後台存檔成功後用 `setSiteSettings` 直接換掉全站共用的設定，同一分頁切到前台立即套用，不需要重新整理或即時推送；其他訪客在下次載入頁面時拿到新設定。

## 後台
- 頁面 [pages/User/MyModel/SiteSettings.vue](../pages/User/MyModel/SiteSettings.vue)（後台選單「網站」分組），四張卡片各自開編輯彈窗（`components/SiteSettings/`）：網站名稱、簡稱與 Logo、搜尋與分享（描述、分享預覽圖、分頁圖示）、模幣（圖示、全站回饋開關與比例、回饋公告文字、每筆最多折抵，彈窗依輸入的比例即時試算範例金額、預覽圖示在文字旁的大小與回饋公告）、全站公告；公告卡片與模幣卡片上有開關可直接切換（公告沒有內容時改開編輯彈窗），模幣卡片另外預覽輪播中的回饋公告。
- 彈窗共用 [composables/useSiteSettingsForm.ts](../composables/useSiteSettingsForm.ts)：打開時讀最新設定、只改這個彈窗的欄位再整筆送出；選的圖片按儲存才上傳，儲存失敗刪掉剛上傳的圖。
- 圖片欄位用共用元件 [components/ImageUploadField.vue](../components/ImageUploadField.vue)（作者頻道也用）：前端先擋格式，超過 2MB 自動壓縮；預覽照實際效果顯示（Logo 放在頁首底色上、分享預覽圖照裁切比例）。

## API 與圖片
- `GET /api/site-settings` 公開，走公開快取（key `site-settings`）；`PUT /api/site-settings` 限站長，成功後只清這個 key（[utils/publicCachePolicy.ts](../utils/publicCachePolicy.ts)）。
- `POST /api/site-settings/image`（限站長）上傳：只收 PNG/JPG/WebP，server 用 sharp 檢查實際格式並依用途重新輸出（共用 [server/utils/managedImage.ts](../server/utils/managedImage.ts)，上傳限制在 [utils/managedImage.ts](../utils/managedImage.ts)；`SITE_IMAGE_SPECS`：Logo 256px WebP、分頁圖示 192×192 PNG、分享預覽圖裁成 1200×630 JPG、模幣圖示 128×128 PNG 等比縮放不裁切），檔名 `site_<用途>_...` 由 server 產生，存到 `images` bucket。
- 儲存時圖片網址必須是本站 R2 `images` bucket、對應用途前綴的單層檔名（[server/utils/siteSetting.ts](../server/utils/siteSetting.ts)）；換掉或移除的舊圖在儲存成功後由 server 刪除（`getReplacedSiteImageUrls`）。`DELETE /api/site-settings/image`（限站長）只用來清儲存失敗而沒用到的圖，目前設定正在用的圖不刪。
- 四個圖片欄位（Logo、分頁圖示、分享預覽圖、模幣圖示）都列入 R2 廢圖清理的引用來源（[r2-cleanup.md](r2-cleanup.md)）。
