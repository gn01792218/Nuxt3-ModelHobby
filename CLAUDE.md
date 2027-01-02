# CLAUDE.md

專案指引，供 Claude Code 在此 repo 工作時自動遵循，避免重複被提醒。本文件只放全站通用、跨功能的規則；單一功能領域的細節規則放 `docs/`，索引見 [docs/README.md](docs/README.md)。

## 專案概觀
Nuxt 3 模型收藏/購入管理系統。資料庫用 Prisma，認證/儲存用 Supabase，圖片存放 S3(R2)。

## 最高指導原則：資安優先
資安優先於本文件所有其他準則，也優先於功能需求、開發速度與使用者體驗；任何規則或需求與資安衝突時，以資安為準並向使用者說明取捨。詳細規則與待處理風險見 [docs/security.md](docs/security.md)。
- grill 需求時就把資安列入必問項目：需求涉及新 API、新資料欄位、檔案上傳、使用者輸入、第三方服務或權限變動時，先釐清誰能讀、誰能寫、資料會出現在哪裡、可能被怎麼濫用，有疑慮先問再動工。
- server 端要取登入者時用 [server/utils/authUser.ts](server/utils/authUser.ts) 的 `getRequestUser`（同一請求只驗證一次），不要直接呼叫 `serverSupabaseUser`；需要站長 id 時用 `requireOwner` 的回傳值。
- 新增/修改 server API 時：寫入一律第一行呼叫 `requireOwner`；開放一般會員寫入的 API，userId 只取自 token 且要加頻率限制；路由參數與 query 用 `parsePositiveInt` 驗證；回給使用者的錯誤不帶出內部資訊。
- 公開 API、SSR 輸出與前端程式碼裡，不准出現進價/賣出價/購買商家等內部欄位、站長或其他使用者的個資、金鑰與只給站長的設定；新增欄位預設不公開，確認前台真的需要才開放，公開回傳一律用明確的 select 或轉換函式過濾。
- 機密（金鑰、連線字串、站長 email）只放 `.env` 與 server 端 `runtimeConfig`，不准寫死在程式、不准放進 `runtimeConfig.public`、不准 commit。
- 使用者輸入的 HTML 一律前後端都經 `sanitizeDescriptionHtml` 清洗，不新增其他 `v-html`；富文本轉純文字、判斷空白用 [utils/richText.ts](utils/richText.ts)，不要為了這兩件事 import 清洗檔。
- 刪檔（R2）等不可逆操作只在 API 成功後執行，且只刪確定屬於該筆資料、由該流程上傳的檔案。
- 開發中發現既有的資安問題，即使不在本次範圍也要主動回報，並記入 [docs/security.md](docs/security.md) 的待處理風險，不要默默略過。
- 收工前檢查本次改動的資安影響（權限、資料外流、輸入驗證、濫用與頻率），在總結中說明結果；新增或調整資安規則時同步更新 [docs/security.md](docs/security.md)。

## 基本準則：撰寫文件（CLAUDE.md / README / SKILL.md / docs）
適用於本文件與 README.md、SKILL.md、docs/** 等所有文件：
- 只描述目前的現狀與規則，不寫流水帳、不記錄開發過程或現況演變（例如「目前仍分散在...」「這是先前發生過...的問題」都不要寫）。
- 新增/調整後直接更新對應章節反映最新狀態，不要疊加「本次異動」「新增於 xxx」「已過時」之類的附加段落或註記；規則或作法過時就直接改掉或刪除。
- 不堆疊 commit hash、PR 編號、ticket 編號等歷史紀錄，這類資訊已存在於 git log 與 PR 系統；確有查找價值才引用少數必要案例，並隨時精簡，不逐案永久保留。
- 已被取代的作法直接刪除或改寫，不用刪除線、註解或「舊版做法」段落長期保留。
- 判斷內容去留的標準是「未來維護者需要知道什麼」，不是「這段程式碼/規則怎麼演變過來的」。
- 用條列，不用長段落；能用檔案連結佐證的規則就附連結，不用文字重述程式碼內容。
- 提到某個 function 時只寫名稱（附連結），不要列出完整參數簽名（如 `fn(a, b, c?)`），參數一改文件就要跟著改；真的需要說明某個參數的行為差異時，用文字描述該參數的效果，不要照抄簽名。
- 需要理由時，一句話帶過即可，不展開說明背景故事。
- 本文件（CLAUDE.md）另外比照業界常見的 AI 指引文件（如 AGENTS.md）風格，每條規則寫成「遇到 X 就怎麼做」的祈使句。
- CLAUDE.md 只放跨功能的通用原則；單一功能領域（例如某個功能的計算規則、權限規則）的細節寫進 `docs/` 底下對應的檔案，CLAUDE.md 本身不列舉這些檔案，只透過 [docs/README.md](docs/README.md) 這個索引檔連結出去，避免每加一個功能 CLAUDE.md 就多一行。判斷標準：影響全站寫法、寫任何功能都要看的準則留在 CLAUDE.md（例如 grill 需求、重複必抽共用、API 呼叫方式、測試、慣例）；只跟單一功能/領域有關的規則獨立成 `docs/` 檔案。
- 新增 `docs/` 檔案時同步在 [docs/README.md](docs/README.md) 加一行連結＋一句話說明；該檔案內容有更新，索引那一句話跟著改到還是準確為止；功能整個移除就把對應檔案與索引行一起刪掉。CLAUDE.md 裡完全不需要跟著變動。

## 基本準則：先 grill 再動工
收到新需求時，先提出詳細問題釐清範圍、邊界情況、資料來源等細節，確認清楚後才開始寫程式，不要憑猜測直接實作。
- 需求形如「A 的地方要跟 B 一樣」時，若 B 的既有實作涵蓋的範圍比使用者明講的還大（例如 B 有多個相關欄位，需求只提到其中一個），只實作使用者明講的部分；其餘欄位是否也要套用，一律先問，不要自己判斷。

## 基本準則：以 UI/UX 體驗規劃需求
規劃與實作需求時，除了功能做得出來，還要從使用者實際操作的角度檢查體驗，有更好的做法就主動提出建議，經使用者確認後再改。
- grill 需求時把 UI/UX 列入必問項目：這個功能最常被怎麼用、要點幾下才完成、資訊放在哪裡最容易看到；常用操作要有最短路徑（例如卡片上的快捷按鈕），不要每次都得打開完整表單。
- 設計畫面時檢查：資訊層級（最重要的數字放最顯眼）、清單變長時是否還看得完（摘要、收合、分批）、手機版是否過長或過擠、預設值是否省事（例如日期預設今天、新欄位自動聚焦）、輸入是否能少打字（例如沿用過去填過的值當建議）。
- 有計算的地方讓使用者看得到算式或依據（例如成本拆解、換算台幣），方便核對。
- 錯誤要盡早在前端擋下並說明原因，不要等送出後才失敗，更不要讓失敗連帶清掉使用者已做的事（例如已選好的圖片）。
- 收工前想一次這次改動的體驗是否還能更好，在總結中列出值得做的優化建議與理由，由使用者決定要不要做。

## 基本準則：重複必抽共用
只要發現「兩處以上」地方使用雷同的計算邏輯、判斷邏輯或 HTML 結構，優先抽成共用 composable / method，或共用元件（component），不要各自複製一份。
- 邏輯類（計算、格式化、狀態判斷）→ 依是否需要用到元件生命週期/響應式（如 `ref`、`computed`、`onMounted`、注入其他 composable 等）決定：
  - 需要 → 抽成 `composables/` 底下的共用 composable。
  - 不需要，純輸入輸出的函式 → 抽成 `utils/` 底下的共用 util（例如既有的 [utils/enumToArray.ts](utils/enumToArray.ts)），不要為了「共用」就一律包成 composable。
- 畫面/HTML 結構類（重複的區塊、卡片、表單片段）→ 抽成 `components/` 底下的共用元件。
- 判斷「雷同」不需要完全一模一樣，只要是同一個概念的計算/顯示（例如「毛利怎麼算、怎麼上色」），出現第二次就該抽，不要等到第三次。
- [docs/profit-and-currency.md](docs/profit-and-currency.md)（`useExchange`、`useProfit`）與區塊標題共用元件 [components/SectionTitle.vue](components/SectionTitle.vue)，都是這個準則的具體案例。

## 基本準則：改動後同步更新文件
每次改完程式碼，收工前主動想一次「這次改動有沒有新增/調整規則、慣例、共用元件、資料來源」，需要就直接更新 CLAUDE.md 或對應的 `docs/**`，不要等使用者提醒才補；去哪個檔案的判斷標準跟「基本準則：撰寫文件」一致。
- 算「規則變了、要更新文件」的情況：新增共用 composable/component/util、新增或調整 API 的權限規則、新增色階或其他之後會被複用的慣例（例如新增 `useCreators.ts` 這種資料來源）。
- 純粹調整視覺樣式（改顏色數值、字級、間距）本身不用寫文件；但如果順便新增了共用元件或新色階，那個「新增」的部分要記錄。

## API 呼叫方式
封裝在 [composables/api/useApiBase.ts](composables/api/useApiBase.ts)，有兩種：
- `fetchApiBase`：純客戶端請求，大部分情境用這個；背景補抓、失敗不需要通知使用者的請求傳 `silentError`（失敗只回傳 null，不跳通知、不動全站 loading）；要依失敗的 HTTP 狀態決定重試或停止時另外傳 `onError` 取狀態碼。
- `useFetchApi`：需要 SSR 的請求（例如首頁模型列表）才用這個。

新增 API 呼叫前先判斷是否需要 SSR，不要自己用裸的 `fetch`/`$fetch`；兩者在瀏覽器端送出前都會先刷新快過期的登入 token（分頁閒置很久後切回來也不會被 `requireOwner` 擋掉），繞過它們就沒有這層保護。
- 同一個 key 的 `useFetchApi` 會被多個元件呼叫時（例如同一頁多個區塊、列表裡每張卡片），一定要傳 `dedupe: 'defer'` 共用進行中的請求；Nuxt 預設會取消前一個再重發，元件一多就會湧出大量資料庫查詢，塞爆連線池（連線數有限，見 [docs/performance.md](docs/performance.md)）導致逾時、開發伺服器卡死。每張卡片都會呼叫的，再加 `getCachedData` 沿用已取得的資料、`silentError: true` 避免一次失敗跳出一整串通知；範例：[composables/api/useShopAPI.ts](composables/api/useShopAPI.ts) 的 `useListings`、[composables/useSaleListings.ts](composables/useSaleListings.ts)。
- 頁面 setup 裡 `await useFetchApi` 會擋住瀏覽器端換頁（網址已變、畫面停在上一頁直到資料回來）；資料要等比較久的頁面改用 `lazy: true` 不 await，載入中顯示骨架畫面，SSR 仍會輸出完整內容；範例：[pages/shop/[listingId].vue](pages/shop/[listingId].vue)。全站換頁的頂端載入條是 [app.vue](app.vue) 的 `NuxtLoadingIndicator`，不要另外再做。
- 資料庫走 Supabase 交易模式連線（`pgbouncer=true`），每次 Prisma 查詢都要多等好幾趟網路往返；同一支 API 有多個彼此不相依的讀取查詢時，用 `prisma.$transaction([...])` 批次送出，不要分好幾輪查；範例：[server/api/shop/listings/[id].get.ts](server/api/shop/listings/[id].get.ts)。
- 對所有訪客相同的公開讀取 API 要快取時用 [server/utils/publicCache.ts](server/utils/publicCache.ts) 的 `getCachedPublicData`，只放已過濾的公開資料；寫入 API 成功後會自動清掉公開快取（路徑規則在 [utils/publicCachePolicy.ts](utils/publicCachePolicy.ts)），新增會影響公開資料的寫入 API 時確認路徑有被涵蓋。
- 前台最常打、所有訪客內容相同的 GET 要加 CDN 快取時，用 [server/utils/cdnCache.ts](server/utils/cdnCache.ts) 的 `withPublicCdnCache`，並把路徑加進 [utils/cdnCachePolicy.ts](utils/cdnCachePolicy.ts) 的白名單（tag 用同名的公開快取 key）；handler 不准讀登入狀態，規則見 [docs/security.md](docs/security.md)。CDN 快取可能晚幾秒到幾分鐘才更新，要依最新數量判斷的畫面（購物車、結帳）改抓不走 CDN 的 API，例如 `/api/shop/live-listings`。
- 新頁面或元件要用全站模型清單 `allModelList` 時：畫面要 SSR 就把路徑加進 [utils/modelListRoute.ts](utils/modelListRoute.ts) 的 `needsModelListOnServer`，否則在瀏覽器端呼叫 `ensureModelList`，見 [docs/performance.md](docs/performance.md)。
- server API 要回給使用者看的中文錯誤訊息，`createError` 用 `message` 帶，不要放 `statusMessage`（h3 會濾掉非 ASCII 字元）。
- server API 解析路由參數或 query 的 id 時用 [utils/parsePositiveInt.ts](utils/parsePositiveInt.ts) 的 `parsePositiveInt`，不合法就回 400/404，不要直接 `Number()` 丟給 Prisma（NaN 會變 500）；會員 id 等 UUID 先用 [utils/uuid.ts](utils/uuid.ts) 的 `isUuid` 檢查；更新/刪除單筆資料要處理「不存在」回 404，不要讓 Prisma 的 P2025 變成 500。

## 測試
測試放在 `test/`，目錄結構鏡射 `composables/`/`utils/`（例如 `composables/useExchange.ts` → `test/composables/useExchange.test.ts`、`utils/favorite.ts` → `test/utils/favorite.test.ts`）。用 `npm run test` (vitest) 執行。新增/修改 composable 或 util 的計算邏輯時，應同步補上或更新對應測試；若邏輯依賴 `useUser`/Pinia store 等 Nuxt runtime，先拆成不依賴 runtime 的純函式放 `utils/` 再測，不要直接測需要 Nuxt context 的 composable。
- 多個測試共用的假資料放 `test/fixtures/`，不要在各測試檔各寫一份。
- 測試不要寫死經 `toLocaleString`／`Intl` 格式化的日期、數字、貨幣字串：不同 Node 版本的 ICU 輸出可能不同（例如日期與時間之間是不換行空白），本機通過、部署環境的測試會失敗；比對時用專案的格式化函式（例如 [utils/order.ts](utils/order.ts) 的 `formatOrderTime`）算出期望值，新增格式化函式時先把輸出統一（例如特殊空白換成一般空白）再測。

## 慣例
- `composables/` 底下的檔案用 Nuxt 的 auto-import，不需手動 import。但 Pinia store（`useMyModelStore`）**沒有**被自動 import，任何檔案要用都必須手動 `import { useMyModelStore } from '~/store/useMyModelStore'`，漏了會在執行期才噴 `useMyModelStore is not defined`。
- Pinia store 用 composition API 寫法（`defineStore(name, () => {...})`），不是 options API。
- 顏色一律用 [tailwind.config.ts](tailwind.config.ts) 已定義的色階（`main` 藍、`acent` 粉紅、`earth` 大地棕、`olive` 軍綠、`steel` 銀灰、`ochre` 赭黃警告色），不要在元件裡寫死 hex 或用 Tailwind 內建色；新增色系也要補滿 `50`~`950` 完整色階。
- 卡片/列表要顯示模型代表圖時，依序 `finish_infos[0].gallery[0]`（完成照）→ `main_img`（主圖）→ `/imagePlaceHolder.jpg`（佔位圖），直接用共用元件 [components/ModelCoverImage.vue](components/ModelCoverImage.vue)（可用 `src` 指定優先顯示的圖，例如商品實拍照；`sizes` 必填，傳圖片實際顯示寬度），不要只讀 `main_img` 或自己重寫三段判斷。範例：[components/MyModel/GalleryCard.vue](components/MyModel/GalleryCard.vue)。顯示上架商品的圖時改用 `getListingImages` 並傳 `finish-fallback="false"`，不退回模型的其他完成作品，規則見 [docs/shop.md](docs/shop.md)。
- 資料庫存的 R2 圖片網址是上傳端點（`R2_ENDPOINT`，瀏覽器讀不到），任何地方要顯示（`<img>`、`<NuxtImg>`、favicon、`og:image`）一律先經 [composables/useMyModelImg.ts](composables/useMyModelImg.ts) 轉成公開網址（網站設定的圖用 `useSiteSettings` 的 `siteImages`），不要直接把資料庫的網址放進 `src`（轉換規則是 [utils/imagePublicUrl.ts](utils/imagePublicUrl.ts) 的純函式；全站共用的 composable／util 不要連帶引入上傳、壓縮、清洗等大型套件，見 [docs/performance.md](docs/performance.md)）；新增會上傳圖片的功能時，實際上傳一張確認畫面有顯示再收工。
- 用 `<NuxtImg>` 顯示 R2/Supabase 上的圖片時，一律帶 `sizes`（依版面斷點寫實際顯示寬度，例如 `sizes="50vw sm:33vw lg:300px"`）或 `width`；沒帶的話圖片 CDN 只轉格式不縮圖，手機會下載完整原圖。本機 `NUXT_IMAGE_PROVIDER=none` 不會縮圖，要看 `srcset` 是否有產生來確認。清單卡片、輪播第二張以後與頁面下方的圖加 `loading="lazy"`（`@nuxt/image` 沒有全站預設，要逐個元件寫），首屏主圖維持 eager、只有首頁橫幅第一張 preload；`ModelCoverImage` 預設懶載入，首屏主圖傳 `loading="eager"`，規則見 [docs/performance.md](docs/performance.md)。
- 固定比例的容器一律用任意值寫法（例如 `aspect-[1/1]`、`aspect-[4/3]`、`aspect-[16/9]`），不要用 `aspect-square`／`aspect-video`：Nuxt UI 內建的 `@tailwindcss/aspect-ratio` 把比例主題值換成 1~16，這兩個 class 不會產生，裡面只有絕對定位圖片的容器高度會變 0。
- 前台要排一整列展示用卡片（模型卡片、商品卡片）時用共用元件 [components/CardGrid.vue](components/CardGrid.vue)（需要語意標籤時用 `tag` 指定，例如 `section`），不要各自寫 `grid-cols`／`gap`，讓全站卡片的欄數與間距一致。
- 前台展示卡片的外框用共用元件 [components/ShowcaseCard.vue](components/ShowcaseCard.vue)（軍綠底、圖片貼齊邊緣、撐滿格線高度），卡片底部的按鈕或售價列用 `mt-auto` 推到底，讓同一列對齊；範例：[components/MyModel/GalleryCard.vue](components/MyModel/GalleryCard.vue)。卡片列表需要大地色底框時用 [components/ShowcasePanel.vue](components/ShowcasePanel.vue)。次要的作品推薦區（要跟主要展示卡片區隔、不佔版面）改用迷你卡片 [components/MyModel/MiniCard.vue](components/MyModel/MiniCard.vue)（方形圖＋一行名稱）；範例：[components/Creator/AuthorCard.vue](components/Creator/AuthorCard.vue)。
- 覆寫 Nuxt UI 元件的 `ui` 樣式時，要整個取代預設值（例如內距、深色模式底色）就加 `strategy: 'override'`；預設的合併模式只蓋掉同一個斷點的 class，`sm:p-6`、`dark:bg-gray-900` 這類預設值會留下來。
- 展示用途（展示頁標題、首頁卡片/輪播、排行榜）要顯示模型名稱時，呼叫 [utils/modelShowcase.ts](utils/modelShowcase.ts) 的 `getModelDisplayName`（有 `display_name` 用展示名稱，否則退回 `name_zh`），不要直接讀 `name_zh`；後台管理用的卡片與表單維持顯示原本的中英文名稱。
- 分頁標籤要顯示「名稱＋(數量)」時用共用元件 [components/CountTabs.vue](components/CountTabs.vue)（items 帶 `label`、`count`，數量還不知道時 `count` 傳 `null` 顯示「–」，不要傳 0；其餘 slot 原樣轉給 `UTabs`；手機上標籤會縮小字級、最多換兩行、高度跟著內容長，分頁再多也不會擠出格子；放在前台固定深色版面時傳 `tone="olive"` 改用軍綠色系，不要另外覆寫 `ui`），不要在各處重寫標籤 slot 與高度設定；範例：[components/MyModel/TabsArea.vue](components/MyModel/TabsArea.vue)、[pages/User/MyModel/Shop.vue](pages/User/MyModel/Shop.vue)。
- 文字過長要截斷時用共用元件 [components/TruncateText.vue](components/TruncateText.vue)（文字用 `text` 傳入，其餘 class 照常加），不要直接寫 `truncate`；可懸停裝置一行＋截斷時滑鼠移入顯示全文，觸控裝置預設最多兩行，空間不夠的地方（例如跑馬燈小卡）用 `touch-lines` 改成一行。
- 一行文字放不下時要改成跑馬燈（例如公告列、洞洞樂最近開出）用共用元件 [components/MarqueeText.vue](components/MarqueeText.vue)（放得下或減少動態效果時自動改成截斷；畫面文字不報讀，呼叫端另外放 `sr-only` 全文；外層加 `group/marquee` 可讓滑鼠移入整塊時暫停），不要各自寫量寬度與捲動動畫。
- 文字顏色要確保對比度至少 4.5:1（WCAG AA），疊在半透明或會變色的底（例如捲動後的頁首）上要以最差情況計算；文字最小用 `text-xs`（12px），不要用 `text-[11px]` 這類更小的自訂字級。
- 頁首導覽新增項目時只改 [composables/useSiteNav.ts](composables/useSiteNav.ts)（頁首右側的購物車按鈕也從這裡取路徑與目前頁面）：公開頁面加進主選單（[components/NavBar.vue](components/NavBar.vue)，目前頁面用膠囊底色），會員頁面加進頭像選單（[components/MyHeader/UserMenu.vue](components/MyHeader/UserMenu.vue)，目前頁面用左側豎條＋勾勾，頭像按鈕同時亮），站長後台頁面加進後台選單的分組（`OWNER_NAV_GROUPS`，同時出現在頁首「後台」下拉 [components/MyHeader/AdminMenu.vue](components/MyHeader/AdminMenu.vue) 與後台頁面側邊欄 [components/AdminSideNav.vue](components/AdminSideNav.vue)，不要放進頭像選單）；頁首新增下拉選單用 [components/MyHeader/DropdownMenu.vue](components/MyHeader/DropdownMenu.vue)＋[MenuLink.vue](components/MyHeader/MenuLink.vue)，膠囊樣式的導覽連結用 [components/NavPillLink.vue](components/NavPillLink.vue)，有分組標題的導覽清單用 [components/NavGroup.vue](components/NavGroup.vue)；目前頁面由 [utils/navActive.ts](utils/navActive.ts) 的 `findActiveNavPath` 判斷並帶 `aria-current="page"`：網址跟項目完全相同才亮，子頁面（例如 `/shop/12`、模型詳細頁）不點亮上層項目，需要讓使用者知道位置時在頁面上放返回連結。
- 要顯示網站名稱、Logo 或全站描述時讀 [composables/useSiteSettings.ts](composables/useSiteSettings.ts)（站長在後台「網站設定」可改），不要寫死站名；頁首品牌區用 [components/SiteBrand.vue](components/SiteBrand.vue)。
- 公開頁面要設定標題、描述、分享預覽圖時用 [composables/usePageSeo.ts](composables/usePageSeo.ts)（標題只傳頁面名稱，會自動接上網站名稱），不要直接寫 `useHead` 的 title/meta；詳細頁找不到資料時 SSR 要回 404 狀態碼，範例：[pages/Gallery/[modelId].vue](pages/Gallery/[modelId].vue)。
- 列表（前台或後台）一次會有幾十張以上卡片時用 [composables/useIncrementalList.ts](composables/useIncrementalList.ts) 分批顯示，列表最後放 [components/LoadMoreTrigger.vue](components/LoadMoreTrigger.vue) 捲到底自動載入，不要一次全部畫出；範例：[pages/index.vue](pages/index.vue)。
- 介面文字（按鈕、標題、提示）一律用繁體中文，不要混用英文（例如寫「登入」不寫 Login）。
- 需要吸睛效果（旋轉漸層外框＋呼吸光暈）時用共用元件 [components/GlowBorder.vue](components/GlowBorder.vue)，不要各自重寫外框動畫，要配合周圍配色時用 `tone` 換色系（例如優惠券用 `gold`）；範例：[components/Shop/SaleButton.vue](components/Shop/SaleButton.vue)、[components/Coupon/SummaryCard.vue](components/Coupon/SummaryCard.vue)。新增的動畫一律在 `prefers-reduced-motion: reduce` 時停用。
- 前端要判斷登入者是否為站長（owner）來顯示 owner 限定功能時，用 [composables/useOwner.ts](composables/useOwner.ts) 的 `isOwner`；站長 email 只能放 server 端 runtimeConfig，不准放進 `public` 或前端程式，實際權限仍由 server 的 `requireOwner` 把關。
- 刪除富文本描述（`RichTextEditor`）裡的圖片時，用 [utils/extractImageFileNamesFromHtml.ts](utils/extractImageFileNamesFromHtml.ts) 的 `extractUploadedDescriptionImageFileNames` 只取編輯器自己上傳的圖（檔名前綴 `DESCRIPTION_IMG_FILE_PREFIX`），不要把描述裡所有 `<img>` 都刪掉，避免誤刪貼進描述的完成照等共用圖片；有描述編輯器的表單用 [composables/useDescriptionImageCleanup.ts](composables/useDescriptionImageCleanup.ts) 處理取消/失敗時的孤兒圖；R2 清檔一律等 API 成功後才做。
- 把 Swiper 輪播放進 CSS grid／flex 版面時，格線要明確給欄寬（例如 `grid-cols-1`），輪播所在的格線項目加 `min-w-0`，否則欄寬會被 Swiper 內部很寬的軌道撐開，手機版超出螢幕；範例：[pages/shop/[listingId].vue](pages/shop/[listingId].vue)。
- 長篇內容（例如富文本描述）要「超過一定高度先收起、顯示展開全文」時用共用元件 [components/ExpandableContent.vue](components/ExpandableContent.vue)（`collapsed-rem` 指定收起高度），不要自己寫 `line-clamp` 或量高度；長篇文字另外限制行寬（例如 `max-w-[40em]`），不要在大螢幕撐滿整行。
- 需要「點標題展開/收起」的區塊時，內容用共用元件 [components/CollapseSection.vue](components/CollapseSection.vue) 包起來（`open` 控制開合，高度過場動畫與收起時不可聚焦都已處理），標題按鈕由呼叫端自己放並帶 `aria-expanded`；範例：[components/ModelFilterPanel.vue](components/ModelFilterPanel.vue)。
- 列表頁的篩選、排序、分頁標籤等「使用者選了什麼」的狀態，用 [composables/useQuerySync.ts](composables/useQuerySync.ts) 同步到網址（`router.replace` 不新增瀏覽紀錄），讓回上一頁保留條件、連結可分享；網址的值一律經 [utils/queryState.ts](utils/queryState.ts) 驗證（只接受既有選項、自由輸入限長度），名稱含符號的值改用英文代碼。模型篩選直接用 `useModelFilter` 的 `query` 設定，見 [docs/model-filter.md](docs/model-filter.md)。
- 點整張卡片/整列觸發動作（例如勾選）時，用 [utils/isInteractiveClick.ts](utils/isInteractiveClick.ts) 的 `isInteractiveClick` 排除點到卡片內按鈕、連結、勾選框或正在選取文字的情況，不要各自寫判斷；勾選框本身保留給鍵盤操作。
- 新增元件時，檔名不要跟它模板裡用到的共用元件同名（例如 `components/Xxx/FormModal.vue` 裡用 `<FormModal>`）：Vue 會把同名標籤解析成元件自己，變成無限遞迴；改用 `EditModal.vue` 這類不同的名稱。
- 有表單的彈窗（新增/編輯）用共用元件 [components/FormModal.vue](components/FormModal.vue)，不要直接用 `UModal`，也不要自己寫標題列與按鈕列：標題、說明、寬度（`size`）、送出文字、檢查錯誤（`error`）都用 props 傳，送出接 `submit` 事件，底部左側的次要按鈕或提示用 `footer-start` slot；`dirty` 傳 [composables/useFormDirty.ts](composables/useFormDirty.ts) 的 `isDirty`（表單帶入初始資料後呼叫 `markClean`），有修改時點外面、Esc、取消與換頁都會先確認放棄；送出用 [composables/useSubmitting.ts](composables/useSubmitting.ts) 的 `useSubmitting` 包起來，並把 `submitting` 傳給 `busy`（送出中不能關閉、放棄或重複送出），放棄時要清孤兒圖接 `cancel` 事件；範例：[components/ModelDetial/PurchaseInfo/EditModal.vue](components/ModelDetial/PurchaseInfo/EditModal.vue)。
- 表單彈窗裡編輯的一律是資料的複本，儲存成功才寫回 store，不要直接改傳入的資料再於取消時還原。
- 表單彈窗的欄位用 [components/FormSection.vue](components/FormSection.vue) 分組（手機單欄、桌機多欄，佔滿整列加 `sm:col-span-full`），日期用 [components/DateField.vue](components/DateField.vue)，選檔按鈕用 [components/FileInput.vue](components/FileInput.vue)；模型、封面、尺寸、購買紀錄欄位用 `components/ModelForm/` 底下的共用欄位元件，新增欄位時改那裡，新增模型與詳細頁會一起套用。
- 不是表單、但要同樣標題列與按鈕列的彈窗（例如清單、匯出），在 `UModal` 裡放 [components/ModalLayout.vue](components/ModalLayout.vue)；全站彈窗的外觀只改這個檔案。
- 彈窗會跟著裝置的淺色/深色模式切換，裡面的文字與底色要兩種都寫（例如 `text-steel-600 dark:text-steel-300`），彈窗裡用切換按鈕 [components/ToggleChip.vue](components/ToggleChip.vue) 要傳 `tone="adaptive"`；頁面本身固定深色底，不受影響。
- 頁面元件的模板最外層要是單一 HTML 元素（例如 `<main>`）：版面的內距由 `NuxtPage` 以 class 傳入，最外層是 `OwnerDataGate` 這類沒有單一根元素的元件時，內距會遺失。
- 後台頁面的資訊卡外框用 [components/PanelCard.vue](components/PanelCard.vue)，名稱／內容的組合用 [components/InfoItem.vue](components/InfoItem.vue)，購買紀錄狀態標籤用 [components/ModelStatusBadge.vue](components/ModelStatusBadge.vue)；範例：[components/ModelDetial/PurchaseInfo/Card.vue](components/ModelDetial/PurchaseInfo/Card.vue)。
- 表單要上傳製作圖片、完成圖片或商品實拍照時，用共用元件 [components/Watermark/ImageList.vue](components/Watermark/ImageList.vue)＋[composables/useWatermarkImageList.ts](composables/useWatermarkImageList.ts)（可逐張加浮水印），不要自己寫 `<input type="file">` 和預覽清單；送出、清檔流程見 [docs/watermark.md](docs/watermark.md)。
- 要顯示進度條（例如湊單、加購解鎖進度）時用共用元件 [components/ProgressBar.vue](components/ProgressBar.vue)（顏色依底色用 `track-class`／`bar-class` 傳入、`label` 給報讀用），不要各自寫 `role="progressbar"` 與寬度計算。
- 要顯示模幣時用 [components/Coin/Amount.vue](components/Coin/Amount.vue)（圖示＋枚數）或 [components/Coin/Icon.vue](components/Coin/Icon.vue)，圖示一律來自 `useSiteSettings` 的 `siteImages.coin`（站長可換），純文字用 `formatCoins`，不要寫死圖片路徑或「枚」「模幣」字串。
- 複製文字到剪貼簿（附「已複製」提示）用 [composables/useCopyText.ts](composables/useCopyText.ts) 的 `copyText`，不要各自呼叫 `navigator.clipboard` 與寫提示。
- 需要使用者確認的操作（例如刪除）用共用元件 [components/ConfirmModal.vue](components/ConfirmModal.vue)，不要用瀏覽器原生的 `confirm()`/`alert()`；用法見 [components/Shop/TemplateListModal.vue](components/Shop/TemplateListModal.vue)，要附預覽或補充說明時放在 default slot（範例：[components/Shop/PaymentAccount/ListModal.vue](components/Shop/PaymentAccount/ListModal.vue)）。
- 手機瀏覽器 focus 時會放大頁面的規則已在 [assets/css/style.css](assets/css/style.css) 用全域 CSS（`input`、`textarea`、`select`、`[contenteditable="true"]` 選擇器）解決，任何新增的表單元素或 contenteditable 編輯區都會自動套用，不需為個別元件另外處理。
- iOS 上彈窗（`UModal`）碰到面板外留白後整個彈窗滑不動的問題，已在 [app.config.ts](app.config.ts) 的 `modal.inner`／`modal.container` 用 `!touch-auto` 全站解決；新增彈窗不需另外處理，覆寫這兩個 `ui` 設定時不要用 `strategy: 'override'` 蓋掉它。
- 數字欄位（`type="number"`）的上下微調箭頭與滾輪改值已全站停用（[assets/css/style.css](assets/css/style.css) 隱藏箭頭、[plugins/disable-number-wheel.client.ts](plugins/disable-number-wheel.client.ts) 在滾輪時讓欄位失焦），新增數字欄位不需另外處理，也不要個別再加 `@wheel` 處理。
