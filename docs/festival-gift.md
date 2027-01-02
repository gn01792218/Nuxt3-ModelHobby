# 節慶禮

站長設定一段期間與幾份禮物（數位套件、會員專屬優惠券），Email 已驗證的會員到領取頁自己領取，例如新年禮；同一套功能可以重複用在其他節日。

## 資料
- `FestivalGift`：網址代碼 `slug`（領取頁 `/gift/<slug>`）、站長名稱 `name`（只給站長）、會員看到的 `title` 與 `description`、寫進套件禮物的祝福 `message`、領取方式 `mode`、選項 `kitSlugs`／`couponIds`、期間、`isActive`。
- `FestivalGiftClaim`：每人每個活動一筆（`festivalGiftId`＋`userId` 唯一），記這次領到的套件與券、領取當下的 Email（只給站長）。
- 領到的套件是一般的 `DigitalKitGift`，記下 `festivalGiftId`（後台數位套件頁標示「節慶禮領取」、我的禮物標示「參加「活動名稱」活動獲得」，見 [digital-kit.md](digital-kit.md)）；領到的券是一般的 `CouponGrant`（見 [coupon.md](coupon.md)）。
- 型別在 [types/festivalGift.ts](../types/festivalGift.ts)，規則在 [utils/festivalGift.ts](../utils/festivalGift.ts)（前端與 server 共用，有測試），server 流程在 [server/utils/festivalGift.ts](../server/utils/festivalGift.ts)。建表 SQL：[prisma/sql/festival-gifts.sql](../prisma/sql/festival-gifts.sql)（部署前執行）。

## 規則
- 領取方式：`one` 從選項裡挑一個（至少兩個選項，選了不能換）、`all` 一次拿走所有目前能領的；選項合計最多 `FESTIVAL_GIFT_OPTIONS_MAX` 個（`parseFestivalGiftInput`）。
- 選項：數位套件（要在 `server/kits` 裡）與「指定會員專屬」的優惠券；新增、編輯時只檢查新加入的選項（套件送完、券過期後仍能編輯或停用活動）。
- 誰能領：登入、Email 已驗證且帳號未刪除（`findGrantableAuthUsers`），期間內（開始日 00:00 到結束日當天結束），每人每個活動一次。
- 能不能領：套件受限量限制（`DigitalKitSetting.stockLimit`，與手動送、買就送合計）；券要能發（`getCouponGrantError`：沒停用、沒過期、沒用完；還沒開始的一般券可以，只送模幣的券要到開始日），會員已經有這張券就不能選（`all` 時略過）。判斷用 `pickFestivalGiftClaim`。
- 加入券的條件：新加入的券要能發；只送模幣的券還沒開始時，開始日不晚於活動開始日也能先加入（`getFestivalCouponSetupIssue`，活動一開放券就已開始），活動開始日改得比已在活動裡的只送模幣券還早時擋下；領取頁對還沒開始的券顯示「優惠券還沒開始」，其餘不能領的券統一顯示「優惠券已領完或已結束」（`toFestivalCouponReason`）。
- 領取在一個交易裡完成（`claimFestivalGift`）：先鎖「會員 × 活動」擋連點，再依 slug 排序鎖要送的套件（`lockKitStock`）、依 id 排序鎖要發的券（`lockCoupon`），讀最新狀態再寫入，限量不會超送；唯一鍵再擋一次重複領取。送出套件後清掉買就送宣傳的快取（剩下的盒數變了）。
- 不寄通知信：只領到一盒套件時直接進拆禮盒，其他情況顯示領到了什麼與「拆開禮物」「查看我的優惠券」按鈕。
- 停用或刪除活動：前台當作不存在（領取頁 404、橫幅與頭像提示消失），已領走的禮物保留；已經有人領過的活動不能刪除、只能停用（刪除 API 用「沒有領取紀錄」當刪除條件），保留誰領過的紀錄，也避免刪掉後用同一個網址重建讓人重複領。
- 站長收回節慶禮領到的套件後，領取頁的「你已經領過」只列出還在的禮物，不能再領同一個活動。

## 頁面與元件
- 站長：`/User/MyModel/FestivalGifts`（後台「會員」分組），新增／編輯 [components/FestivalGift/EditModal.vue](../components/FestivalGift/EditModal.vue)、領取紀錄 [ClaimsModal.vue](../components/FestivalGift/ClaimsModal.vue)（會員名稱依暱稱 → 登入帳號名稱顯示並連到會員管理的詳細資料，旁邊附 Email）、預覽領取頁 [PreviewModal.vue](../components/FestivalGift/PreviewModal.vue)（停用、還沒開始的活動也能看）；列表顯示每個選項領走幾份（點「已領 N」打開只列出領了這個選項的領取紀錄）、目前不能領的原因，還沒結束的活動所有選項都不能領（或只能選一個卻只剩一個）時提醒。
- 領取頁：[pages/gift/[slug].vue](../pages/gift/[slug].vue)（公開，SSR，找不到回 404）；禮物選項用 [components/FestivalGift/OptionList.vue](../components/FestivalGift/OptionList.vue)（與站長預覽共用，不能選的原因用 `getFestivalGiftOptionBlocker`），`one` 是單選卡片＋確認視窗；未登入顯示「登入後領取」並帶回原頁，Email 未驗證說明要先驗證；標題旁有分享按鈕，領完後另外邀請分享給朋友一起領。已經領過的人回來時，領到的套件卡片整張變成「去拼裝」連結、領取區按鈕也是「去拼裝」（剛領完才是「拆開禮物」），連到哪一份用 `getClaimedKitGiftPaths`；進行中的活動先用頭像提示已讀到的領取狀況（`claimedFestivalGifts`，帶 `kitSlugs`）顯示，不等這一頁的狀態 API，讀到後再補上優惠券與領到的項目。領完後推薦商店的其他數位套件（排除領到的那盒，活動裡沒選的排前面；領取結果帶 `kitSlugs`）；活動結束或禮物都送完時改成「錯過了？」推薦，活動的套件排前面（元件見 [digital-kit.md](digital-kit.md)「販售」）。
- 橫幅：[components/FestivalGift/Banner.vue](../components/FestivalGift/Banner.vue) 放在首頁與商店頁最上方，進行中、而且還有禮物可以領的活動才顯示（套件都送完或下架、券都停用或結束的活動不再宣傳），只在瀏覽器端抓；登入者已經領過的活動縮成一行「已領取＋活動名稱」，連結由 `getClaimedFestivalGiftLink` 決定（領到一盒套件直接進那一盒、好幾盒到我的禮物、沒有套件到我的優惠券），下方附一行連到商店數位套件的連結，登入者要等讀到自己的領取狀況（`useFestivalGiftNotice` 的 `claimedFestivalGifts`）才顯示，不會先出現大橫幅再縮小；快取在站長管理節慶禮、數位套件、優惠券時清除，會員領走最後一盒套件時由領取流程清除。
- 快結束提醒：剩 `FESTIVAL_GIFT_ENDING_SOON_DAYS` 天以內時，橫幅、頭像選單項目與領取頁標出「只剩 N 天」「今天最後一天」（`describeFestivalGiftEndingSoon`）。
- 頭像提示：[composables/useFestivalGiftNotice.ts](../composables/useFestivalGiftNotice.ts) 讀進行中、還沒領、而且還有東西可以領的活動（能領的只剩自己已經有的券也不算），頭像紅點亮起、會員選單最上方出現「領取＋活動名稱」（選單項目由 `useSiteNav` 的 `festivalLinks` 產生）；資料由頭像選單的會員摘要（`GET /api/me/summary`，見 [members.md](members.md)「頭像選單會員摘要」）一起讀進來，寫進 `applyFestivalGiftNotice`；領完直接從清單拿掉並記成已領過（橫幅跟著縮小），換頁時會員摘要每隔一分鐘重讀一次，在別的分頁或裝置領完、活動結束或送完後提示跟著消失。

## API 與權限
- 站長（第一行 `requireOwner`、回應 `no-store`）：`GET`／`POST /api/admin/festival-gifts`、`PUT`／`DELETE /api/admin/festival-gifts/[id]`、`GET /api/admin/festival-gifts/[id]/claims`（含 Email）、`GET /api/admin/festival-gifts/choices`（可選的套件與會員專屬券）、`GET /api/admin/festival-gifts/[id]/preview`（預覽領取頁）；寫入成功後清掉公開快取 `festival-gifts`（[utils/publicCachePolicy.ts](../utils/publicCachePolicy.ts)）。
- 公開：`GET /api/festival-gifts`（橫幅，走公開快取，只回活動名稱、說明、期間、套件 slug 與券的張數；快取裡另外存的可領選項只在 server 算會員提示用，不回給前台）、`GET /api/festival-gifts/[slug]`（領取頁，不快取；只回套件摘要、套件有沒有設限量、券給會員看的摘要與能不能領，不回剩下幾盒、券的次數與站長名稱）。
- 會員（userId 取自 token、回應 `no-store`）：頭像提示與橫幅的資料（進行中的活動裡還沒領的，與已經領過的活動及從中領到、目前還在的套件禮物 id 與各是哪一盒）由 `GET /api/me/summary` 的 `festivalGifts` 回傳（查詢在 `myFestivalGiftNoticeQueries`、組回應在 `buildMyFestivalGiftNotice`）、`GET /api/me/festival-gifts/[slug]`（Email 是否驗證、領過什麼、已經有哪些選項裡的券）、`POST /api/me/festival-gifts/[slug]/claim`（頻率限制 `FESTIVAL_GIFT_CLAIM_RATE_LIMIT`，先計次再查活動）。
- 資料表 `FestivalGift`、`FestivalGiftClaim` 開啟 RLS 不建 policy。
