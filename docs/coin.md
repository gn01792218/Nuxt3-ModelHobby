# 模幣

本站專用的點數：1 模幣＝1 元、不會過期，可以折抵訂單或兌換數位套件。常數與計算在 [utils/coin.ts](../utils/coin.ts)（前端與 server 共用，有測試），server 流程在 [server/utils/coin.ts](../server/utils/coin.ts)。

## 不能用錢買
- 模幣只能靠訂單回饋、優惠券與站長發放取得，不要新增付錢換模幣的功能：付錢換點數會變成禮券／預付儲值，拿來戳洞洞樂更會變成付費抽獎（賭博風險）。
- 洞洞樂不提供付錢加購次數，次數只從消費滿額送與站長發放來，見 [poke-game.md](poke-game.md)。

## 設定
- 存在網站設定那一筆，在後台「網站設定」改（見 [site-settings.md](site-settings.md)）：
  - `coinRewardEnabled`：全站回饋開關，網站設定的模幣卡片上可直接切換。關閉時只停依比例的回饋，商品另外設定的固定枚數照送；已下單的訂單照下單時存好的 `coinReward` 入帳。
  - `coinRewardPercent`：全站回饋比例，最多小數 `COIN_REWARD_PERCENT_DECIMALS` 位，預設 `COIN_REWARD_PERCENT_DEFAULT`（資料庫欄位 `coinRewardRate`）。
  - `coinAnnouncementText`：回饋公告文字，留空用依比例產生的 `getDefaultCoinAnnouncementText`。
  - `coinMaxUsePercent`：每筆最多折商品金額的比例（整數），預設 `COIN_MAX_USE_PERCENT_DEFAULT`。
  - `coinImageUrl`：模幣圖示。
- 算回饋一律用實際套用的比例（`getEffectiveCoinRewardPercent`，全站回饋關閉時是 0）：前端用 `useSiteSettings` 的 `coinRewardPercent`，不要直接讀 `siteSettings.coinRewardPercent`；比例乘金額用 `applyCoinRewardPercent`（換成萬分之幾的整數再算，避免浮點誤差），顯示比例用 `formatCoinRewardPercent`。
- 圖示沒上傳時用 [public/coin.svg](../public/coin.svg)（`COIN_DEFAULT_IMAGE`，經 `useSiteSettings` 的 `siteImages.coin` 取得）。
- 下單、結帳資料一律用 `loadCoinSettings` 讀最新設定，不走公開快取。

## 顯示
- 圖示用 [components/Coin/Icon.vue](../components/Coin/Icon.vue)，圖示＋枚數用 [components/Coin/Amount.vue](../components/Coin/Amount.vue)，純文字（通知信、賣貨便文字）用 `formatCoins`。
- 訂單的回饋說明用 [components/Coin/RewardNote.vue](../components/Coin/RewardNote.vue)（結帳頁傳 `estimate` 顯示預計；訂單頁依狀態顯示已入帳或已作廢）。
- 優惠券與模幣頁（`COIN_PAGE_PATH`）的模幣區 [components/Coin/Panel.vue](../components/Coin/Panel.vue)：餘額、規則說明、異動紀錄（[components/Coin/LogList.vue](../components/Coin/LogList.vue)，原因文字 `COIN_REASON_LABELS`）。
- 頭像選單的「優惠券與模幣」下方顯示餘額（會員摘要的 `coins`，存在 `useCouponNotice`）。
- 全站回饋開啟且比例大於 0 時，公告列跟站長公告輪播一則回饋公告（連到商店），規則見 [site-settings.md](site-settings.md)。

## 回饋
- 商品可設定固定回饋枚數 `Listing.coinReward`（0 代表不回饋），沒設定就依全站比例以售價計算（`getListingCoinReward`），商品卡片、商品頁、購物車顯示；設定與批次編輯見 [shop.md](shop.md)。
- 訂單的回饋在下單時算好存進 `Order.coinReward`（`calculateOrderCoinReward`）：固定枚數照件數送；其餘以實付商品金額（扣加購少收、優惠折抵、依比例分攤的模幣折抵，不含運費）乘全站比例後無條件捨去。用模幣折的部分不回饋。
- 用了有「送模幣」的優惠券，贈送枚數存在 `Order.couponCoinReward`，規則見 [coupon.md](coupon.md)。
- 訂單變成「已完成」時兩者一起入帳（`awardOrderCoins`）；已完成的訂單不能退款，不用收回。取消、退款的訂單不會入帳。
- 確認入帳、已出貨、已到店的通知信提醒完成後會回饋幾枚（`coinRewardLines`，面交訂單寫面交完成後入帳）。

## 折抵
- 結帳頁預設勾選使用，可取消；只折優惠後的商品金額，最多 `coinMaxUsePercent`%、不折運費，付款後至少留 `COUPON_MIN_PAYABLE` 元（`calculateCoinUse`，經 `calculateOrderAmounts`）。
- 下單時 server 在交易裡重讀餘額、重算金額，跟結帳頁不同回 409；扣款用條件式更新（`spendOrderCoins`），餘額不足回 409。
- 確認入帳前取消（買家、站長、逾期）或退款：退回這筆折抵的模幣（`releaseOrderCoins`）。
- 模幣折抵不算進洞洞樂滿額送的金額（`getOrderPokeAmount`）；確認入帳記錄的賣出價不扣模幣折抵。
- 數位套件的獨立結帳不能用模幣折抵，另外用模幣價全額兌換（站長收回兌換的禮物會退回），見 [digital-kit.md](digital-kit.md)。

## 站長調整
- 會員詳細資料可以手動加減（[components/Coin/AdjustForm.vue](../components/Coin/AdjustForm.vue)，`parseCoinAdjustInput`）：原因必填、會員在異動紀錄看得到；扣除不能扣到負數（前端先擋，server 用條件式更新再擋一次）。

## 資料
- `CoinBalance`：每位會員的餘額；`CoinLog`：異動紀錄（原因 `CoinReason`，見 [types/coin.ts](../types/coin.ts)），同一筆訂單同一種原因只記一次（唯一鍵），重複觸發也只算一次。
- 訂單記下 `coinUsed`、`coinReward`、`couponCoinReward`；金額明細 [components/Shop/Order/AmountSummary.vue](../components/Shop/Order/AmountSummary.vue) 列出模幣折抵。
- SQL：[prisma/sql/coins.sql](../prisma/sql/coins.sql)、[prisma/sql/coin-reward-settings.sql](../prisma/sql/coin-reward-settings.sql)（部署前執行；後者執行後到部署完成前不要改全站回饋比例，部署後在網站設定確認比例正確再執行 [coin-reward-settings-cleanup.sql](../prisma/sql/coin-reward-settings-cleanup.sql) 刪掉舊的整數比例欄位）；移除舊購物金欄位與資料表的 [prisma/sql/coins-cleanup.sql](../prisma/sql/coins-cleanup.sql)（部署後執行，還有購物金餘額或舊訂單資料時會中止）。

## API 與資安
- 餘額只經 [server/utils/coin.ts](../server/utils/coin.ts) 在交易裡增減，扣款一律條件式更新。
- 會員：`GET /api/me/coins`（自己的餘額與最近 `COIN_LOG_LIMIT` 筆異動，userId 取自 token、`no-store`）；異動紀錄只帶出這位會員自己的訂單編號。結帳資料 `checkout-data` 的 `coin` 與會員摘要的 `coins` 也只回登入者自己的。
- 站長：`POST /api/admin/members/[userId]/coins`（`requireOwner`、檢查 UUID 與帳號存在），會員詳細資料的 `coins` 含餘額與異動。
- 用模幣領優惠碼、兌換數位套件的 API 與頻率限制見 [coupon.md](coupon.md)、[digital-kit.md](digital-kit.md)。
