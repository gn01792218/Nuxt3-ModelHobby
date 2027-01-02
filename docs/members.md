# 會員資料與會員管理

## 會員資料（會員自己改）
- 頁面 [pages/User/Profile.vue](../pages/User/Profile.vue)（頭像選單「會員資料」，限登入）：暱稱與簡介，存在 `Profile` 資料表（建表 SQL：[prisma/sql/member-profile.sql](../prisma/sql/member-profile.sql)），沒設定過的會員沒有這筆資料。
- 讀寫 API `GET`／`PUT /api/me/profile`：userId 只取自登入 token、只能改自己的、寫入有頻率限制（`PROFILE_UPDATE_RATE_LIMIT`）；不在公開快取的路徑底下，寫入不清快取。
- 欄位規則在 [utils/member.ts](../utils/member.ts) 的 `parseMemberProfileInput`，前後端共用：暱稱最多 `MEMBER_NICKNAME_MAX_LENGTH` 字、不能換行；簡介是純文字，最多 `MEMBER_BIO_MAX_LENGTH` 字、可以換行；都可以留白；控制字元與零寬、雙向覆寫等看不見的格式字元一律拒絕（ZWJ 只在組合 emoji 中間放行），簡介裡的 Tab 轉成空白。
- 暱稱不能含有 `MEMBER_RESERVED_NICKNAME_WORDS`（「站長」「官方」「客服」「賣家」等）或網站名稱、簡稱（`getReservedNicknameError`；全形半形、大小寫、空白與標點都忽略，外觀像英文的西里爾／希臘字母換成英文後比對；繁簡不會自動轉換，保留字要兩種寫法都列；網站名稱不到 3 個字不比對）；server 讀網站設定、前端讀 `useSiteSettings` 傳入。暱稱沒改時不重新檢查，站長改了網站名稱後會員仍能只改簡介。
- 可見範圍：暱稱屬於公開資訊，目前顯示在頁首頭像選單與後台會員管理；之後要公開顯示（例如留言）時，公開 API 只回暱稱。簡介只給本人與站長看。
- 會員資料頁有未儲存的修改時，換頁會先確認（[composables/useUnsavedChanges.ts](../composables/useUnsavedChanges.ts)）。

## 會員名稱怎麼顯示
- 一律用 `getMemberDisplayName`：自己設定的暱稱 → 登入帳號的名稱（`getAccountName`，取 Google 等登入帶的 `full_name`／`name`）→ fallback。
- 登入者自己的名稱讀 [composables/useMyProfile.ts](../composables/useMyProfile.ts)（全站共用一份，存檔後頁首立刻更新，換帳號或登出時清空），不要直接讀 `user_metadata`。

## 頭像選單會員摘要
- 頁首頭像選單開頁只送一個請求 `GET /api/me/summary`（[server/api/me/summary.get.ts](../server/api/me/summary.get.ts)）：暱稱與簡介、未拆封禮物數、可用優惠券張數、節慶禮提示、洞洞樂剩餘次數與待寄實體獎品（功能沒開放時為 null）、模幣餘額；限登入、userId 只取自 token、回應 `private, no-store`。
- 會員自己的讀取全部併進同一個 `prisma.$transaction`（一趟資料庫往返）；各欄位的查詢與組回應跟原本的 API 共用（`myProfileQuery`＋`toMyProfile`、`unopenedGiftCountQuery`、`myCouponsQueries`＋`toMyCouponsResponse`、`myFestivalGiftNoticeQueries`＋`toMyFestivalGiftNotice`），要加欄位時同樣把查詢拆成可併入的形式，不要多一輪。
- 前端 [composables/useMemberSummary.ts](../composables/useMemberSummary.ts) 讀到後寫進各自的共用狀態（`useMyProfile`、`useGiftNotice`、`useCouponNotice`、`useFestivalGiftNotice`、`usePokeNotice`），其他元件照舊讀那些狀態；換頁時距離上次讀取超過 `MEMBER_SUMMARY_REFRESH_MS` 才重讀整份摘要（`shouldRefreshMemberSummary`）。

## 會員管理（站長）
- 頁面 [pages/User/MyModel/Members.vue](../pages/User/MyModel/Members.vue)（後台選單「會員」分組）：列出所有註冊帳號（Supabase `auth.users`，含沒下過單的），分頁標籤（全部／近 30 天新加入／有成交／沒成交／Email 未驗證，`MEMBER_TABS`，人數跟著搜尋變；新加入的天數與摘要卡片共用 `isRecentMember`）、搜尋（Email、暱稱、登入帳號名稱）與排序同步到網址。
- API 限站長：`GET /api/admin/members`（清單）、`GET /api/admin/members/[userId]`（詳細，userId 先經 [utils/uuid.ts](../utils/uuid.ts) 的 `isUuid` 檢查，不合法或帳號不存在回 404）；查詢在 [server/utils/memberAdmin.ts](../server/utils/memberAdmin.ts)。
- 摘要卡片（會員總數、近 30 天新加入、有成交的會員）可以點：清掉搜尋並切到對應分頁，有成交的會員一併改成依消費金額排序。
- 統計口徑：
  - 成交訂單數與金額只算 `PAID_ORDER_STATUSES`（站長確認入帳後的狀態），金額是訂單 `total`（買家實付）。
  - 最近下單不分訂單狀態。
  - 專屬券是拿到的會員專屬券張數；用券次數包含優惠碼與自動套用等所有券，不算確認入帳前取消而退回的紀錄。
- 詳細彈窗 [components/Member/DetailModal.vue](../components/Member/DetailModal.vue)：訂單與收藏用 `useIncrementalList` 每批 10 筆分批顯示；單筆訂單連到訂單管理的「全部」分頁並以訂單編號搜尋；「在訂單管理查看」帶 `?member=會員 id`，訂單管理只列這位會員的訂單並顯示可清除的篩選標籤（網址值不是 UUID 就忽略）。
- 會員管理網址帶 `?member=會員 id` 時，讀完清單直接打開這位會員的詳細彈窗（關閉時拿掉，找不到帳號時提示），其他後台紀錄要連到某位會員時用這個網址（範例：[components/FestivalGift/ClaimsModal.vue](../components/FestivalGift/ClaimsModal.vue)）；網址值不是 UUID 就忽略。
- 詳細彈窗也顯示模幣餘額與異動，站長可以手動加減（`POST /api/admin/members/[userId]/coins`，規則見 [coin.md](coin.md)）。
- 送數位套件：勾選會員後按「送數位套件」，規則見 [digital-kit.md](digital-kit.md)，勾選限制與發券相同。
- 發券：勾選會員（或在詳細彈窗按「發優惠券」）後用 [components/Member/GrantCouponModal.vue](../components/Member/GrantCouponModal.vue) 選一張可發放的會員專屬券，沿用優惠券的發券 API 與通知信（規則見 [coupon.md](coupon.md)），一次最多 `COUPON_GRANT_EMAILS_MAX` 位。
- 發券會寄通知信、發了收不回，所以只能勾選畫面上看得到的會員（「勾選畫面上的 N 位」只勾已顯示的，換搜尋關鍵字或分頁會清掉勾選）；Email 未驗證的帳號（`auth.users.email_confirmed_at` 為空）標示「Email 未驗證」，不能勾選也不能發券，發券 API 在 server 端也只接受已驗證的帳號，略過的人數會回報在發券完成的提示（`formatGrantResultMessage`）。
