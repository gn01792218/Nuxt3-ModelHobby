# 資安規則與待處理風險

- 資安是開發流程的最高指導原則（見 [CLAUDE.md](../CLAUDE.md)「最高指導原則：資安優先」），本文件記錄具體規則；開發中發現的新風險一律加進「待處理風險」，處理完就從清單刪除並把作法寫進對應規則章節。

## 權限與身分
- 所有寫入 API（含 R2 上傳/刪除）第一行呼叫 `requireOwner`；開放一般會員寫入的例外只有收藏（見 [favorites.md](favorites.md)）、下單／買家訂單動作（見 [shop.md](shop.md)「購物車與訂單」；購買數位套件另外要求 Email 已驗證，見 [digital-kit.md](digital-kit.md)「販售」）、結帳的優惠試算（見 [coupon.md](coupon.md)）、修改自己的暱稱／簡介（見 [members.md](members.md)）、數位套件的進度、作品名稱及公開展示頁開關（見 [digital-kit.md](digital-kit.md)）與領取節慶禮（見 [festival-gift.md](festival-gift.md)，另外要求 Email 已驗證）：userId 一律取自登入 token、查詢都加上本人條件（別人的資料回 404）、加頻率限制。
- 唯一開放未登入訪客寫入的是瀏覽統計的計次（`POST /api/analytics/view`、`POST /api/analytics/cart`，見 [analytics.md](analytics.md)）：只收白名單欄位、不存 IP 與 User-Agent、依 IP 限制頻率、不清公開快取；統計結果的讀取 API 限站長，瀏覽次數與轉換數字不出現在公開 API 與 SSR 輸出。
- 模型選項（品牌／比例／題材）的清單讀取公開（只有名稱），新增、改名、刪除、排序與含使用數量的後台清單限站長；名稱在 server 端檢查長度、控制字元與格式（見 [model-options.md](model-options.md)）。
- 站長 email 只放在 server 端的 `runtimeConfig.ownerEmail`（環境變數 `OWNER_EMAIL`），不准放進 `runtimeConfig.public`；server 判斷用 [server/utils/requireOwner.ts](../server/utils/requireOwner.ts) 的 `isOwnerRequest`/`requireOwner`（`requireOwner` 回傳站長本人，需要站長 id 時直接用回傳值）。
- server 端取登入者一律用 [server/utils/authUser.ts](../server/utils/authUser.ts) 的 `getRequestUser`（`requireOwner`、`requireUser` 都經過它），不要直接呼叫 `serverSupabaseUser`：一律用 `getUser` 向 Supabase 驗證 token，不改成只解碼 JWT 的 `getClaims`/`getSession`；結果（含未登入）快取在該請求的 `event.context`，同一請求只驗證一次，不跨請求保存。
- 哪些頁面限站長/限會員由 [utils/restrictedRoutes.ts](../utils/restrictedRoutes.ts) 判斷，全域路由守衛與登出共用；新增限定頁面時改這裡；路徑比對一律不分大小寫（路由本身不分大小寫，分大小寫會被小寫網址繞過）。登出時公開頁面留在原頁，限定頁面一律回首頁（[composables/useAuth.ts](../composables/useAuth.ts) 的 `logout`）。未登入進限定頁面先導到登入頁並帶 `redirect`，登入後只跳回 `getSafeRedirectPath` 允許的站內路徑；Google 登入完成一律先回登入頁換到登入狀態再跳轉（[utils/safeRedirect.ts](../utils/safeRedirect.ts) 的 `getOAuthCallbackPath`），不要讓 OAuth 直接回限定頁面，否則 SSR 路由守衛會連同授權碼一起導走。忘記密碼由 [pages/forgotPassword.vue](../pages/forgotPassword.vue) 寄重設信（畫面不透露 Email 是否註冊），信中連結回 [pages/resetPassword.vue](../pages/resetPassword.vue)，只有網址帶 Supabase 的 code 且換到登入狀態才能設定新密碼（預設 PKCE，要用申請的同一個瀏覽器開啟）；這頁網址要加進 Supabase「Redirect URLs」。登入/註冊失敗的訊息一律經 [utils/authError.ts](../utils/authError.ts) 的 `getAuthErrorMessage` 轉成中文提示，不用原生 `alert`、不把 Supabase 的英文原文顯示給使用者。
- 前端判斷站長用 [composables/useOwner.ts](../composables/useOwner.ts) 的 `isOwner`（依登入者 id 快取）：SSR 時直接在 server 比對（登入者由 `@nuxtjs/supabase` 的 server plugin 用 `getUser` 驗證過、站長 email 讀 server 端 runtimeConfig，比對用 [utils/ownerEmail.ts](../utils/ownerEmail.ts) 的 `matchesOwnerEmail`），只有布林值隨 payload 帶到瀏覽器；瀏覽器端換帳號時改問 `GET /api/auth/owner`（只回布林值）。server 端分支一律包在 `import.meta.server` 裡，不要把站長 email 或比對結果以外的資料寫進 `useState`；全域路由守衛 [middleware/auth.global.ts](../middleware/auth.global.ts) 每次換頁呼叫 `ensureOwnerStatus`，[app.vue](../app.vue) 在換帳號時重新確認。

## 資料外流
- 公開 API 與 SSR 內容不准帶出進價等內部資料：模型清單 `GET /api/myModels` 只帶明確列出的欄位（[server/utils/myModel.ts](../server/utils/myModel.ts) 的 `publicModelListSelect`，不含購買紀錄與 `userId`）；模型相關 API（公開清單、單一模型、站長清單）的收藏一律只回收藏數（`favoriteCount`），不回收藏者的 userId，收藏/取消收藏 API 也只回自己的狀態與收藏數；登入者自己收藏了哪些只能經 `GET /api/favorites/mine`（userId 取自 token、`Cache-Control: private, no-store`）取得（見 [favorites.md](favorites.md)）；單一模型 `GET /api/myModels/public/[id]` 的購買紀錄只帶 `id`/`modelId`/`status`/`amount`（`publicModelInclude`），完成資訊也用明確欄位（`publicFinishInfoSelect`，不帶對應的購買紀錄 id）；完整購買紀錄走限站長的 `GET /api/myModels/admin`（`ownerModelInclude`），其餘回傳完整購買紀錄的讀取 API 也限站長。
- store 的 `allModelList` 非站長只載公開版，站長在瀏覽器端改載完整版（[composables/useFetchMyModels.ts](../composables/useFetchMyModels.ts)）；站長身分消失（登出、換帳號）時 [app.vue](../app.vue) 用 `loadPublicModels` 先清空再換回公開版，抓取失敗就維持空清單；每次載入都有編號，完整版回應回來時已不是站長或已有更新的載入就丟掉，不讓登出後才回來的完整版寫回瀏覽器。前台畫面只能用公開欄位，進價、賣出價、賣出通路、購買商家/平台、日期、購買紀錄備註與追加金額只能在後台畫面使用。後台頁面用到 `allModelList`／`myModelList` 的內容一律包在 [components/OwnerDataGate.vue](../components/OwnerDataGate.vue) 裡：SSR 與剛開頁只有公開清單，完整版載入前顯示骨架、失敗時顯示重試，不渲染用公開清單算出的不完整內容；從清單找單筆模型時，在 gate 內仍找不到才顯示找不到（範例：[pages/User/MyModel/ModelDetail-[modelId].vue](../pages/User/MyModel/ModelDetail-[modelId].vue)）。
- 公開資料快取（[server/utils/publicCache.ts](../server/utils/publicCache.ts)）只准放對所有訪客相同、已經過公開欄位過濾的資料，不准放站長版資料、使用者個資或依登入者而不同的內容；整頁 HTML 不做 CDN 快取（SSR 會讀登入 cookie，頁面可能帶有登入者資料）。
- Netlify CDN 快取標頭只能經 [server/utils/cdnCache.ts](../server/utils/cdnCache.ts) 的 `withPublicCdnCache` 加，且路徑要在 [utils/cdnCachePolicy.ts](../utils/cdnCachePolicy.ts) 的白名單 `CDN_CACHE_ROUTES` 裡：這些 handler 不准讀登入狀態（`getRequestUser`、`requireOwner`、`serverSupabase*`、cookie／Authorization 標頭），只能回對所有訪客相同的公開資料；資料抓成功後才呼叫（錯誤回應不能被快取），回應前會拿掉 `Set-Cookie`。新增白名單時同步把 handler 加進 [test/utils/cdnCachePolicy.test.ts](../test/utils/cdnCachePolicy.test.ts) 的防呆清單；依登入者不同的 API 不要自己設 `Cache-Control: public`，必要時設 `private, no-store`。sitemap 只列公開清單裡的頁面，robots.txt 禁止收錄會員/後台/登入頁面（[utils/seo.ts](../utils/seo.ts)）。
- 公開商品 API 的規則見 [shop.md](shop.md)（`toPublicListing`、聯絡資訊需登入）；購物車狀態 `GET /api/shop/cart-status`（公開）只回狀態與上架中商品的名稱（`getCartListingStatus`），已下架、刪除或不存在的商品不回名稱，避免用 id 查出未公開的商品，一次最多 `MAX_ORDER_ITEMS` 個 id；公開商品 API 一律用 `listingInclude`，`ownerListingInclude` 只用在限站長的 API；外部平台售價只公開算好的比價售價（`platformPrices`，站長確認要對外比價），手填售價與加價規則不公開，沒有比價的商品也不透露是否同時掛平台。公開商品需要對應賣家休假時用 `publicListingInclude` 取模型的 `userId`，回傳前一律經 `withSellerVacation` 拿掉，帳號識別碼不對外。
- 訂單含收件人姓名、手機、Email、門市等個資：只在本人訂單頁與站長訂單管理顯示，一律瀏覽器端抓、不走 SSR、不進公開快取，回應帶 `Cache-Control: no-store`；站長列表預設遮罩姓名與手機；公開商品 API 不帶任何訂單資料。訂單金額與運費一律由 server 依資料庫重算，不信任前端價格。
- 收款帳號存在資料庫（`ShopPaymentAccount`，可多組），讀寫 API 限站長；買家只在本人訂單待匯款（`needsTransfer`）時從訂單明細 API 與通知信看到使用中那組的匯款欄位（`paymentInfoSelect`，不含站長自訂名稱與其他備用帳號），結帳前只回「是否有使用中帳號」的布林值；不放 `.env` 以外的前端程式或 `runtimeConfig.public`。
- 收款帳號是被盜帳號後最可能被改的欄位：使用中帳號的匯款欄位有變更（含新增並啟用、切換、停用收款）時一律寄通知信到 `OWNER_EMAIL`（只寫帳號末四碼，不寫完整帳號），讓站長能馬上發現；銀行名稱由 server 依代碼從清單帶入，不信任前端傳的名稱。寄給買家的「收款帳號已更新」通知只寄到待匯款訂單的下單者 Email，信中提醒以訂單頁顯示的帳號為準。
- 站長的訂單通知信設 Reply-To 為買家（下單帳號的 Email），站長從自己的信箱回覆時買家會看到站長 Email，這是站長主動聯絡時的取捨；買家的信一律不設 Reply-To，站長 Email 不會出現在任何寄給買家的信裡。
- 通知信用 Gmail SMTP 寄出，帳號與應用程式密碼只放 server 端 `runtimeConfig`（環境變數 `GMAIL_USER`、`GMAIL_APP_PASSWORD`）；買家通知只寄到下單時登入 token 的 Email，信件只用純文字、主旨去除換行，避免標頭注入。
- 優惠券：公開宣傳 API 只回給買家看的欄位與公開優惠碼（不含站長名稱、使用次數、會員專屬券與發放對象）；會員專屬券的發放名單、使用紀錄與「下過單的會員」清單含 Email，只在限站長的 API 回傳；依 Email 找帳號只在 server 端查 Supabase `auth.users`，只發給 Email 已驗證的帳號（避免通知信寄到不屬於本人的信箱），找不到或未驗證的 Email 只回給站長。折抵金額與能不能用一律由 server 重算，下單時鎖住券的資料列檢查次數，優惠碼類型要帶相符的代碼、會員專屬要有發給本人，不能只帶 id 使用別人的券（見 [coupon.md](coupon.md)）。
- 會員管理：會員清單與單一會員詳細資料（Email、登入時間、簡介、訂單、收藏）只在限站長的 `/api/admin/members` 回傳、不快取；`auth.users` 只在 server 端查且只取需要的欄位，`raw_user_meta_data` 只取出名稱、不整包回傳。會員簡介只給本人與站長看；暱稱屬於公開資訊，公開 API 只回暱稱，不回 Email 與登入帳號名稱；暱稱擋看不見的格式字元、冒充本站人員的保留字與網站名稱（見 [members.md](members.md)）。
- 模幣等同折抵現金：只經 server 在交易裡增減（扣款一律條件式更新、依「訂單＋原因」唯一鍵記錄，重複觸發只算一次）；會員只能讀自己的餘額與異動（userId 取自 token），會員能觸發的入帳（領優惠碼、兌換套件）都有頻率限制；站長手動調整限 `requireOwner`、原因必填且不能扣到負數。不要新增付錢換模幣或洞洞樂次數的功能（禮券／儲值與付費抽獎的法律風險），見 [coin.md](coin.md)。
- 加購活動：公開 API 只回買家看的欄位，只帶上架中的商品 id（已下架、刪除的不公開），不含站長名稱與使用次數；訂單明細的活動 id 快照不回給買家。加購價一律由 server 依資料庫重算，前端只送商品 id 與數量，不能自己宣稱用加購價（見 [add-on.md](add-on.md)）。
- 第三方平台的範本或匯出檔（例如蝦皮批次上架範本，含賣場 ID）不放 R2（公開 bucket）、不 commit 進 repo；需要保存時存資料庫、讀寫限 owner、回應帶 `Cache-Control: no-store`（見 [shop.md](shop.md)）；匯出內容只用售價與公開圖片網址，不帶進價、購買商家。
- 資料庫 `public` schema 的資料表一律開啟 RLS 且不建 policy：資料只經 server API 以 Prisma（資料表擁有者連線，不受 RLS 影響）存取，前端不直接用 Supabase client 查表，避免 anon key 透過 Supabase REST 繞過 `requireOwner`。新增資料表時在建表 SQL 加 `ENABLE ROW LEVEL SECURITY`，或執行 [prisma/sql/enable-rls-all-tables.sql](../prisma/sql/enable-rls-all-tables.sql)。

## 輸入與輸出
- 寫入 API 不准把 request body 整包丟給 Prisma，一律用欄位白名單轉換（例如 [server/utils/finishInfo.ts](../server/utils/finishInfo.ts) 的 `parseFinishInfoBody`、`parseListingBody`），避免前端改到 `modelId`、`id`、`userId` 等不該改的欄位。
  - 模型、尺寸、購買紀錄的白名單是 [utils/modelInput.ts](../utils/modelInput.ts) 的 `parseMyModelInput`、`parseModelSizeInput`、`parsePurchaseInfoInput`（純函式，有測試），API 用 [server/utils/requireValidInput.ts](../server/utils/requireValidInput.ts) 的 `requireValidInput` 把檢查失敗轉成 400；新增這類寫入 API 時比照處理。
  - 新增模型的擁有者（`userId`）取登入者，不信任前端傳的值。
- YouTube 影片只存影片 ID（[utils/youtube.ts](../utils/youtube.ts) 驗證格式），不接受使用者貼的網址或 iframe 語法直接輸出；播放器用 `youtube.com/embed`、點擊後才載入（訪客按播放前不會載入任何 YouTube 內容），iframe 加 `sandbox`（見 [video.md](video.md)）。
- 網站設定（[docs/site-settings.md](site-settings.md)）全部是公開資料，公開讀取只回 `toSiteSettings` 明確挑的欄位；寫入與上傳圖片限站長。圖片只收 PNG/JPG/WebP（不收 SVG，避免夾帶腳本），server 用 sharp 檢查實際格式並重新縮放轉檔、檔名由 server 產生；儲存時圖片網址必須是本站 R2 `images` bucket、網站設定前綴（`site_`）的檔案，不接受外部網址；公告連結只接受站內路徑（拒絕 `//`、`/\` 開頭）或 https 網址（`isSafeAnnouncementLink`），前台輸出前再檢查一次。
- 作者頻道（[docs/creators.md](creators.md)）全部是公開資料，公開讀取只回 `toCreator`／`toCreatorSummary` 明確挑的欄位；寫入與上傳圖片限站長，圖片檢查與網站設定相同（頻道前綴 `creator_`）；簡介前後端經 `sanitizeDescriptionHtml` 清洗；社群連結只接受 https，指定平台要是該平台網域，不接受帶帳密的網址；前台連結加 `rel="noopener noreferrer nofollow"`；代稱限小寫英數字與 `-`，格式不對不查資料庫。
- 富文本一律經 [utils/sanitizeDescriptionHtml.ts](../utils/sanitizeDescriptionHtml.ts) 前後端都清洗，`v-html` 只透過 `RichTextViewer` 輸出。
- HTML 通知信裡的文字（套件名稱、活動名稱、祝福等）一律經 [utils/escapeHtml.ts](../utils/escapeHtml.ts) 的 `escapeHtml` 當純文字放進去，網址屬性也要跳脫；同一封信保留內容相同的純文字版。
- R2 相關 API 收到的 bucket 名稱一律經 [utils/r2Cleanup.ts](../utils/r2Cleanup.ts) 的 `resolveR2BucketName` 白名單轉換，只接受 `StorageBucket` 的兩個 bucket；不可逆的 R2 刪除只刪 server 自己判斷符合條件的檔案（見 [r2-cleanup.md](r2-cleanup.md)）。
- 從 R2 取回檔案內容給瀏覽器的 API（`GET /api/S3/object`，浮水印補加用）限站長，只接受白名單 bucket、單層檔名（不含斜線與控制字元），只回傳圖片並禁止快取（見 [watermark.md](watermark.md)）；不要做成開放給訪客的代理。
- 浮水印在上傳前就合成進圖片，R2 上不保留沒有浮水印的原圖；補加浮水印時舊圖在儲存成功後立刻刪除，但已經被瀏覽器或圖片 CDN 快取的舊網址可能還會存在一段時間。
- 站長貼給買家的外部付款連結（賣貨便賣場）一律經 `parseMyshipUrl` 白名單檢查：只接受 https 且主機完全等於 `MYSHIP_HOST`，不可帶帳密或埠號；買家頁面與信件提醒連結的正確網域，避免站長帳號被盜時被拿來寄釣魚連結（見 [shop.md](shop.md)「7-11 賣貨便」）。新增其他要寄給買家的外部連結時比照處理。
- 路由/query 的 id 用 `parsePositiveInt` 解析（見 CLAUDE.md「API 呼叫方式」）。
- 登入後跳回的 `redirect` 參數一律經 [utils/safeRedirect.ts](../utils/safeRedirect.ts) 的 `getSafeRedirectPath` 過濾，只接受站內相對路徑，避免開放式重新導向；任何地方要導向登入頁（`navigateTo` 或連結/按鈕的 `to`）一律用同檔的 `getLoginRoute` 帶上目前頁面，不要直接寫 `/login`。

## 濫用防護
- 安全標頭設在 [nuxt.config.ts](../nuxt.config.ts) 的 `routeRules`（禁止被其他網站嵌入、站內 iframe 只允許本站與 `www.youtube.com`（`frame-src`）、`nosniff`、Referrer/Permissions Policy）；新增第三方嵌入或需要相機等權限時要同步調整。
- 註冊頁用前端蜂蜜罐（隱藏欄位＋太快送出）擋簡單機器人，判斷在 [utils/botTrap.ts](../utils/botTrap.ts)；疑似機器人時假裝註冊成功、不送出。
- 一般會員能觸發的寫入只清相關的公開快取（收藏只清模型清單與該模型，[utils/publicCachePolicy.ts](../utils/publicCachePolicy.ts) 的 `getPublicCacheKeysToClear`），避免會員連續操作就讓全站快取失效。
- 限量優惠券在確認入帳前取消（含逾期）會退回使用次數（見 [coupon.md](coupon.md)），避免被多個帳號「下單後取消」耗光；不公開的優惠碼建議至少 8 碼隨機，降低被多帳號猜中的機會。
- 一般會員寫入依登入帳號限制頻率（[server/utils/memberRateLimit.ts](../server/utils/memberRateLimit.ts)：收藏/取消收藏合併計次、建立訂單、買家訂單動作、優惠試算、修改暱稱與簡介、數位套件存進度與開關展示頁、領取節慶禮、戳洞洞樂各自計次，輸入優惠碼另外限制能試幾個不同代碼（[utils/rateLimit.ts](../utils/rateLimit.ts) 的 `createDistinctRateLimiter`，同一個代碼重算不計次），防暴力猜碼；查不到的優惠碼與不宣傳的優惠碼不能用時一律回同一句，不透露代碼是否存在），超過回 429；另外每位買家尚未確認付款（`HOLDING_ORDER_STATUSES`：待付款與待確認入帳，回報匯款只是買家自述，站長確認入帳前都算）的訂單同時最多 `MAX_PENDING_ORDERS` 筆、商品合計最多 `MAX_HELD_ITEM_QUANTITY` 件，其中待付款的賣貨便最多 `MAX_PENDING_MYSHIP_ORDERS` 筆（下單時依使用者取 advisory lock，平行送出也不會超過；被擋時訊息說明原因與解除方式），待付款訂單一律有期限會自動取消（匯款看付款期限、賣貨便看開賣場期限），避免惡意鎖住庫存；計數存在伺服器記憶體（[utils/rateLimit.ts](../utils/rateLimit.ts)），serverless 多實例時各自計算，屬於基本防護。新增其他一般會員可寫入的 API 時比照加上頻率限制。

## 待處理風險
- 依賴套件弱點：`yarn audit` 正式依賴有嚴重/高風險弱點，執行期相關的是 `h3`（request smuggling，需 ≥1.15.5）、`sharp`/libvips（處理上傳圖片）、`@aws-sdk/client-s3` 內的 `fast-xml-parser`、`nuxt-swiper` 內的 `swiper`（prototype pollution）。需升級 `nuxt`、`@nuxt/image`、`@aws-sdk/client-s3`、`sharp`、`nuxt-swiper` 並做回歸測試。`exceljs`（蝦皮匯出）依賴的 `archiver`/`glob`/`uuid` 有中度弱點，但只在站長瀏覽器讀寫使用者自選的範本，不經伺服器、不碰檔案系統，風險低；有修正版時再升級。
- 訂單個資會一直保存在資料庫，尚未有訂單完成一段時間後清除或遮罩的機制（見 [plans/shop.md](plans/shop.md)）。
- 頻率限制存在伺服器記憶體，serverless 多實例或冷啟動時會被分散或重置，惡意帳號仍可能多開實例刷單；目前靠尚未確認付款的筆數與件數上限、24 小時逾期取消兜底，濫用變多時改用資料庫或外部儲存計數。
- Supabase Storage：程式已不再上傳到 Supabase Storage，需到 Supabase 後台確認舊 bucket 的 policies 沒有開放匿名上傳/刪除，並移除 [composables/useSupabase.ts](../composables/useSupabase.ts) 未使用的上傳/刪除函式。
- 註冊防機器人只有前端蜂蜜罐，直接呼叫 Supabase API 的機器人擋不住；要完整防護需在 Supabase 開啟 CAPTCHA（建議 Cloudflare Turnstile），註冊與帳密登入帶 `captchaToken`。
- 尚未設定完整的 Content-Security-Policy（目前只有 `frame-ancestors`、`frame-src`），需盤點 Supabase、R2、Google 登入等外部來源後再加。
- 通知信額度可被刷爆：「下單後取消」一輪寄 4 封信，Gmail 每日寄信上限用完後，當天的訂單通知與「收款帳號變更」警示信都寄不出去；需限制每位使用者每天的通知信數量、買家取消不即時寄站長信，長期改用交易型寄信服務。
- 公開快取仍可被會員刷掉一部分：收藏只清模型清單與該模型的快取，但幾個帳號連續按收藏仍會讓模型清單（首頁最主要的查詢）一直重建；下單成功也會清掉全部公開快取（受下單頻率與待付款上限限制）。收藏與下單也會呼叫 Netlify 清除 CDN 快取（同一個 tag 每 5 秒最多清 2 次，超過回 429 只記 log），連續收藏時站長寫入後的清除可能被擋下，前台最多晚約 6 分鐘（60 秒快取＋300 秒過期後先回舊資料）才更新。濫用變多時對模型清單的重建加冷卻時間、收藏不清 CDN 快取，或下單只清商品相關的 key。
- 瀏覽計次可被灌水：訪客代碼由瀏覽器自己產生，腳本換代碼、換 IP 就能墊高訪客、單項瀏覽與加入購物車次數，也能在訪客來源塞入垃圾網域或標記（每天最多 `MAX_DAILY_CUSTOM_SOURCES` 種，超過併入「其他」，但這幾種仍可能是垃圾內容；後台只顯示文字、不產生連結）（頻率限制在記憶體，serverless 多實例時各自計算）；只影響站長看到的統計數字，不影響金流與資料；濫用變多時改在 Netlify 設定依 IP 的頻率限制，或改用伺服器簽發的訪客代碼。
- 洞洞樂即時更新用 Supabase Realtime 的公開頻道（見 [poke-game.md](poke-game.md)）：任何拿到 anon key 的人都能發假通知，讓開著洞洞樂頁的人重讀盤面（每頁最多每 2 秒一次、讀公開快取），通知內容一律不採用；被濫用時改用 Realtime 私有頻道（只允許 server 發送）。每戳一洞也會清 `poke-board` 的 CDN 快取，戳得很密時會撞到 Netlify 清除的頻率上限，主選單紅點最多晚約 6 分鐘更新。
- 公開讀取 API 沒有頻率限制：商品明細 `GET /api/shop/listings/[id]` 不走公開快取、每次送多個查詢（數位套件展示頁 `GET /api/kit-showcase/[token]` 與節慶禮領取頁 `GET /api/festival-gifts/[slug]` 也每次查資料庫，但代碼格式不對直接回 404 不查），未登入的腳本可以連續請求塞滿資料庫連線池；需把商品明細放進公開快取或加進 CDN 快取白名單（列表類的公開 GET 已走 CDN 快取，見「資料外流」），或在 Netlify 設定依 IP 的頻率限制。
- 下單沒有檢查 Email 是否已驗證（`requireUser` 只檢查有登入）：依賴 Supabase 後台開啟 Confirm email，若被關掉，任何人可用別人的 Email 註冊下單，讓本站寄信給陌生人；需在下單與優惠試算加上 `email_confirmed_at` 檢查。
- 逾期訂單取消沒有排程，在讀取商品、訂單與下單時順便處理，沒有流量時逾期通知信會延後到下一個請求才寄；Nitro 的 Netlify 入口沒有接上平台的 `waitUntil`，信件只能在回應前寄完（最多等 6 秒）；需改用排程（Netlify Scheduled Functions 或外部 cron 呼叫有密鑰保護的 API）。
