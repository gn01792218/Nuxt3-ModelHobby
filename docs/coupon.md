# 優惠券

## 資料
- `Coupon`：站長名稱 `name`（只給站長）、買家看到的名稱 `title` 與說明、發放方式 `distribution`、優惠碼 `code`（只有優惠碼類型，唯一、大寫）、折扣規則、加碼送模幣 `coinBonus`、期間、次數上限、適用範圍、`promote`（前台宣傳）、`isActive`、`usedCount`（已使用次數）。
- `CouponGrant`：會員專屬券發給誰（userId＋發放當下的 Email），同一張券同一位會員只有一筆。
- `CouponRedemption`：一張訂單最多一筆使用紀錄（`orderId` 唯一），記使用者與折抵金額；只送模幣的領取紀錄沒有訂單（`orderId` 為 null、`discount` 為 0），改記領取當下的 `email` 給站長對帳。
- 訂單快照：`Order.couponId`／`couponTitle`／`discount`，`OrderItem.discountShare`（這列分到的折抵）；之後改券或刪券不影響已成立的訂單。
- 型別在 [types/coupon.ts](../types/coupon.ts)，規則與計算在 [utils/coupon.ts](../utils/coupon.ts)（前端與 server 共用，有測試），server 流程在 [server/utils/coupon.ts](../server/utils/coupon.ts)、站長管理在 [server/utils/couponAdmin.ts](../server/utils/couponAdmin.ts)。建表 SQL：[prisma/sql/coupons.sql](../prisma/sql/coupons.sql)（部署前執行）。

## 規則
- 發放方式：
  - 公開優惠碼：買家在結帳頁輸入，代碼 6～20 碼英文、數字或連字號，不分大小寫（`normalizeCouponCode`）。
  - 指定會員專屬：站長從下過單的會員勾選或輸入 Email 發放，或放進節慶禮讓會員自己領（見 [festival-gift.md](festival-gift.md)），只有被發放的帳號能用；不會在前台宣傳。
  - 自動套用活動：符合條件就在結帳頁列為可用，不用輸入。
- 折扣方式：折抵固定金額；百分比（`discountValue` 是折掉的百分比，可設最多折抵金額，無條件捨去）；免運費（折抵下單時的基本運費，運費是 0 時不能用，站長事後追加的運費不折抵）；只送模幣（見下方）。
- 加碼送模幣：折扣券可另設 `coinBonus`，用這張券的訂單完成後入帳（下單時記進訂單，入帳流程見 [coin.md](coin.md)），條件文字列「另送 N 模幣（訂單完成後入帳）」。
- 只送模幣（`isCoinOnlyCoupon`）：不折金額，`coinBonus` 至少 1；只能是公開優惠碼或指定會員專屬（不能自動套用），儲存時清掉折扣數值、最低消費與適用範圍，每人可用次數固定 1（每人限領一次），總使用次數就是可領人數。
  - 公開優惠碼：會員在「優惠券與模幣」頁輸入代碼，或點全站優惠裡的「領取模幣」領取，結帳試算、下單、自動套用與前台宣傳（`GET /api/shop/promotions`）都不會出現這類券；我的優惠券領過後標「已領取」。
  - 指定會員專屬：站長發放、節慶禮、洞洞樂發出時直接入帳並寄入帳通知信，發出後不能收回（要扣回由站長在會員詳細資料調整模幣）。
  - 已發放或已有人領取的券不能在只送模幣與其他折扣方式之間切換。
- 條件：期間（開始日 00:00 到結束日當天結束，存成隔天 00:00，`toCouponPeriod`）、最低消費（以適用商品的小計計算）、總使用次數、每人可用次數；判斷用 `getCouponLimitError`，金額用 `calculateCouponDiscount`。
- 適用範圍（`CouponScope`）：全部空陣列為全店；可限指定商品、品牌、類型、比例、題材、商品狀態（可上架的購買紀錄狀態）；不同欄位要全部符合、同一欄位符合任一個即可（`isLineInCouponScope`）。
- 範圍裡的選項改名時，券的範圍跟著改成新名稱（`renameCouponScopeOption`）；指定的商品或選項被刪除時不自動移除（清空會變成全店適用），編輯視窗把失效的值標成「已刪除」讓站長取消，儲存時只檢查這次新加入的值，失效的舊值不會擋住停用等修改；新增、編輯券在交易內先取選項共用鎖（`lockModelOptions` 的 shared）再檢查與寫入，改名取獨占鎖，兩者依序執行，改名同步不會被同時送出的編輯蓋回舊名稱。
- 每筆訂單限用一張：結帳頁列出所有可用的券（折抵多到少），預設選最多的，買家可改選或不使用（[components/Shop/Order/CouponPicker.vue](../components/Shop/Order/CouponPicker.vue)）；換取貨方式等重新試算期間不能送出訂單，試算失敗時不再帶著輸入的代碼重算。
- 湊單提示：只差最低消費的券（期間、次數都符合，購物車有適用商品）在結帳頁與購物車直接列出「再買 NT$ X 就能用」、進度與「回商店湊單」按鈕，差最少的排前面（[components/Coupon/SpendHint.vue](../components/Coupon/SpendHint.vue)，計算用 `getCouponSpendProgress`、排序用 `sortBySpendShortfall`）；其他原因不能用的券收在折疊清單。購物車頁用 [composables/useCartCouponSpendHints.ts](../composables/useCartCouponSpendHints.ts)：登入者走試算 API（購物車變動後稍等再送，避免連續改數量時一直請求），未登入只算公開宣傳中不限商品的活動（公開活動帶 `minSpend`、`scopeAll`，條件文字本來就公開）。
- 下單即算使用；確認入帳前取消（買家取消、站長取消待付款或待確認入帳、逾期自動取消）會退回：使用紀錄標上 `releasedAt`（保留給站長對帳，優惠券詳細標示「已退回」）、`usedCount` 減一，每人次數與總量都不再計入（[server/utils/coupon.ts](../server/utils/coupon.ts) 的 `releaseCouponRedemption`，在取消交易內、釋放商品保留之後呼叫）；確認入帳後退款不退還。避免限量券被「下單後取消」耗光。結帳頁選了券就顯示 `COUPON_REFUND_NOTICE`，送出前再跳確認視窗；我的優惠券頁與發券通知信也寫同一段文字；取消通知信告訴買家優惠券已退回。計算已使用次數的查詢一律加 `releasedAt: null`；判斷能不能刪除、修改優惠券時仍計入已退回的紀錄（訂單上留有使用紀錄）。
- 金額：有加購價時一律以加購後的金額計算（最低消費、百分比折扣、分攤，見 [add-on.md](add-on.md)）；運費級距以折扣前的商品總額計算；折抵後整筆至少留 `COUPON_MIN_PAYABLE`（1 元）要付，0 元訂單沒辦法走匯款流程（`calculateCouponDiscount`、`calculateOrderAmounts` 都會套用）；商品折扣依各列金額比例分攤到 `discountShare`（最大餘數法，`allocateDiscount`），免運費不分攤；確認入帳時賣出價記成折扣後單價（`getDiscountedUnitPrice`，取到小數 2 位，除不盡時跟實收差幾分錢屬允許誤差），毛利跟著反映。
- 已有訂單用過或已有人領取模幣的券不能刪除，只能停用；已發放或已有人使用的券不能改發放方式。
- 會讀券的狀態再寫入的流程（下單、刪除、編輯、發放、收回）一律先在交易內用 `lockCoupon` 鎖住券的資料列再檢查，避免檢查後才被同時進行的另一個流程改掉（例如刪券時剛好有人下單）。

## 流程
- 結帳試算 `POST /api/shop/coupon-quote`（登入者）：依購物車與取貨方式回傳可用的券、不能用的原因（只差最低消費時另帶 `ruleText` 與差多少的 `progress`）與優惠碼錯誤；價格以資料庫為準。查不到、停用或不在期間的優惠碼一律回同一句「無效或已過期」；不宣傳（`promote` 關閉）的優惠碼不能用時也回同一句、不列出券名與原因（下單時同樣只回「已失效」），前台宣傳中的代碼才說明具體原因。
- 建立訂單時（[server/utils/order.ts](../server/utils/order.ts) 的 `createOrder`）在同一個交易內 `applyCouponInOrder`：`lockCoupon` 鎖住券的資料列再檢查期間、次數、優惠碼或發放對象並重算折抵，同時下單也不會超過上限；不能用回 409 讓買家回結帳頁重選；成功後 `recordCouponRedemption` 寫使用紀錄並加 `usedCount`。
- 發會員專屬券（`grantCoupon`）：從 Supabase `auth.users` 依 id 或 Email 找帳號（只在 server 端查，只接受 Email 已驗證的帳號），已發過的略過，新發的寄 `buildCouponGrantedMail`（[utils/couponMail.ts](../utils/couponMail.ts)，經 `sendUserMails` 分批寄送，最多等幾秒就回應、其餘在背景寄完，寄信失敗不影響發放）；找不到或未驗證的 Email 只回給站長，勾選的會員裡帳號已刪除或未驗證的人數也一併回報（`formatGrantResultMessage`）；已停用、已過期或已用完的券不能發放；還沒開始的一般券可以先發，只送模幣的券發放時就入帳，要到開始日才能發（`getCouponGrantError`，站長發券、節慶禮、洞洞樂共用；優惠券「發放與紀錄」的發放按鈕不能發時停用並說明原因）。
- 只送模幣的會員專屬券發出時，三個發券處（`grantCoupon`、節慶禮領取、洞洞樂發獎）都在發券的同一個交易內呼叫 `settleCoinCouponGrants`：每位新拿到券的會員記一筆沒有訂單的領取紀錄、累加 `usedCount`、`addCoins`（原因 `coupon-redeem`）；總數上限以「已用＋這次人數」檢查，不夠就整批擋下。通知信 `buildCouponGrantedMail` 對這類券改寫「已將 N 模幣存入您的帳戶」。
- 領取只送模幣的優惠碼（`redeemCoinCode`）：`lockCoupon` 後確認是只送模幣的公開優惠碼、代碼相符、期間與次數可用，寫領取紀錄、累加 `usedCount` 並入帳；查不到、停用、不在期間內一律回「這個優惠碼無效或已過期」，已領過、已領完才說明原因。

## 頁面與元件
- 站長：`/User/MyModel/Coupons` 優惠券管理（後台「商店」分組），新增/編輯 [components/Coupon/EditModal.vue](../components/Coupon/EditModal.vue)、發放與使用紀錄 [DetailModal.vue](../components/Coupon/DetailModal.vue)、發放 [GrantModal.vue](../components/Coupon/GrantModal.vue)。
- 會員：`/User/Coupons` 優惠券與模幣（頭像選單，限登入；模幣區見 [coin.md](coin.md)，區內放領取代碼的 [components/Coin/RedeemForm.vue](../components/Coin/RedeemForm.vue)），分「我的專屬券」與「全站優惠」兩區（清單元件 [components/Coupon/MyCouponList.vue](../components/Coupon/MyCouponList.vue)）：全站優惠跟前台宣傳同一批（宣傳中、已開始、未結束、未發完的公開優惠碼與自動套用活動），不宣傳的優惠碼不列出；兩區都依本人的使用紀錄標「可使用／已使用」與剩餘次數，可用的排前面，可用的公開優惠碼能複製，可領取的只送模幣優惠碼改成「領取模幣」按鈕（跟輸入框共用同一個領取流程，成功後更新餘額並重新讀取優惠券）。頭像選單的「我的優惠券」旁顯示可以用的張數（兩區 `usable` 加總，`countUsableMyCoupons`；由會員摘要 `GET /api/me/summary` 一起回，查詢與計算跟這一頁共用 `myCouponsQueries`＋`toMyCouponsResponse`，讀到這一頁時數字跟著同步，0 不顯示，不算進頭像紅點）。
- 前台宣傳：商店列表與購物車放 [components/Coupon/PromotionList.vue](../components/Coupon/PromotionList.vue)（`promote` 且已開始的公開優惠碼可複製、自動套用活動），只在瀏覽器端抓；給買家看的券卡片（宣傳、我的優惠券、結帳選券）一律用 [components/Coupon/SummaryCard.vue](../components/Coupon/SummaryCard.vue)，結帳頁只有已選的券加光暈（`glow`），折抵金額放票根下方（`stub` slot）；只送模幣的券票根顯示模幣圖示與枚數，有加碼送模幣的券票根多一行「＋N 模幣」（`CoinAmount`）。站長的使用紀錄彈窗對沒有訂單的紀錄顯示「領取模幣」、領取當下的 Email 與入帳枚數，不連到訂單。
- 訂單金額明細 `AmountSummary` 帶 `discount`／`couponTitle` 顯示「優惠折抵」，買家與站長訂單頁、通知信（`buildOrderMail`）都會列出。

## API 與權限
- 公開：`GET /api/shop/promotions`（只回 `CouponSummary` 欄位＋公開優惠碼，不含站長名稱、次數、會員專屬券；走公開快取，回應前再依時間過濾）。
- 登入者：`POST /api/me/coin-redeem`（body `{ code }`，回傳入帳枚數與最新的模幣摘要；userId 與 Email 只取自 token 對應的帳號，Email 要已驗證；頻率限制 `COIN_REDEEM_RATE_LIMIT`，不同代碼跟結帳輸入優惠碼共用 `COUPON_CODE_RATE_LIMIT` 計次；不影響公開快取）、`POST /api/shop/coupon-quote`、`GET /api/shop/my-coupons`（回傳 `member` 專屬券與 `sitewide` 全站優惠，只帶本人的使用狀態），userId 取自 token，回應 `no-store`；試算有頻率限制（`COUPON_QUOTE_RATE_LIMIT`）；輸入優惠碼另外限制一段時間內能試幾個不同代碼（`COUPON_CODE_RATE_LIMIT`，同一個代碼重算不計次）。
- 站長（第一行 `requireOwner`、回應 `no-store`）：`/api/shop/coupons`（`GET` 清單、`POST` 新增）、`PUT`/`DELETE /[id]`、`GET /[id]/detail`（發放名單與使用紀錄，含 Email）、`POST /[id]/grants`、`DELETE /[id]/grants/[grantId]`、`GET /buyers`（下過單的會員）。
- 欄位白名單 `parseCouponInput`（前後端共用）；品牌／比例／題材要存在於模型選項、指定商品要存在，由 `requireValidCouponScope` 檢查（編輯時只檢查新加入的值）。
