# 購物金與洞洞樂金錢加購

洞洞樂的金錢加購：結帳時每加購 1 次付 `pokeBuyPrice` 元，站長確認入帳後全額回饋同額購物金，再送 1 次戳洞機會。購物金目前只從這裡來。

## 為什麼是「同額購物金＋送 1 次」
- 付錢換「可能中獎、可能銘謝惠顧」的機會接近刑法賭博罪的構成；付出的錢全額換成等值購物金，戳洞機會是附贈，才屬於贈獎。
- 不要改成付錢只換次數，也不要把回饋改成有門檻的優惠券或低於付款金額的購物金。

## 設定
- 存在網站設定那一筆（`pokeBuyEnabled`、`pokeBuyPrice`、`pokeBuyMaxPerOrder`），跟洞洞樂的其他設定一起在洞洞樂後台改（[pages/User/MyModel/PokeGame.vue](../pages/User/MyModel/PokeGame.vue)），網站設定表單不帶（`POKE_SETTING_KEYS`、`omitPokeSettings`）。
- 洞洞樂開放而且打開金錢加購時結帳頁才有加購區（`getPokeBuyOffer`）；價格沒填用 `POKE_BUY_DEFAULT_PRICE`。
- 結帳頁的加購設定由結帳資料 `checkout-data` 的 `pokeBuy` 依最新設定帶來，不用頁面載入時的網站設定；送出被 409 擋下重抓資料時跟著更新。

## 結帳
- 加購區 [components/Poke/BuyPicker.vue](../components/Poke/BuyPicker.vue)：每筆 0～上限次；還差滿額送下一次的金額比加購價格多時提示加購（`getPokeBuySuggestion`）。
- 購物金預設全額折抵、可取消勾選；只折扣掉優惠後的商品金額，不折運費、不能拿來付加購金額（避免用購物金再買購物金），付款後至少留 `COUPON_MIN_PAYABLE` 元（`calculateCreditUse`）。
- 金額一律經 `calculateOrderAmounts`：`total = itemsTotal + shippingFee − discount − creditUsed + pokeBuyAmount`，追加運費再加上去。優惠券門檻以折抵購物金前的金額判斷。
- 下單時 server 以最新設定檢查是否開放與每筆上限，在鎖住這位買家的交易裡重讀餘額，用條件式扣款（`spendOrderCredit`）；金額跟結帳頁不同回 409。
- 數位套件訂單不能加購也不能用購物金。
- 下單、確認入帳等通知信的金額列出購物金折抵與加購；確認入帳信另外說明回饋的購物金已入帳，附優惠券與購物金頁網址（`STORE_CREDIT_PAGE_PATH`）。

## 訂單流程
- 確認入帳：加購的次數跟滿額送的一起記成同一筆 `PokeChanceLog`（`awardOrderPokeChances`，功能關閉時加購的次數照送、先存著），加購金額轉成購物金（`awardOrderPokeBuyCredit`）。
- 確認入帳前取消（買家、站長、逾期）：退回這筆折抵的購物金（`releaseOrderCredit`），加購還沒生效不用處理。
- 退款：加購的錢跟著訂單退給買家，同時收回回饋的購物金與次數（可能變負數，之後回饋的先抵扣），這筆折抵的購物金也退回。
- 滿額送次數的金額（`getOrderPokeAmount`）不含加購金額；用購物金付的商品金額照算。
- 購物金是預付的現金，確認入帳記錄的賣出價不扣購物金折抵。

## 資料
- `StoreCredit`：每位會員的餘額，可能是負數；`StoreCreditLog`：異動紀錄（原因見 [types/storeCredit.ts](../types/storeCredit.ts)），同一筆訂單同一種原因只記一次（唯一鍵），重複觸發也只算一次。
- 訂單記下 `creditUsed`、`pokeBuyCount`、`pokeBuyAmount`，金額明細 [components/Shop/Order/AmountSummary.vue](../components/Shop/Order/AmountSummary.vue) 各列一行。
- SQL：[prisma/sql/poke-game.sql](../prisma/sql/poke-game.sql)（兩張表開 RLS，只由 server 用 Prisma 存取）。

## API 與資安
- 購物金只在訂單流程的交易裡增減（[server/utils/storeCredit.ts](../server/utils/storeCredit.ts)），沒有會員或站長直接改餘額的 API。
- 會員看自己的餘額與最近異動：`GET /api/me/store-credit`（userId 取自 token、`no-store`），顯示在優惠券與購物金頁（[components/StoreCredit/Panel.vue](../components/StoreCredit/Panel.vue)）；結帳資料 `checkout-data` 的 `storeCredit` 與會員摘要 `/api/me/summary` 的 `storeCredit`（頭像選單「優惠券與購物金」下方顯示餘額，存在 `useCouponNotice`）也只回登入者自己的。
- 站長在會員詳細資料看得到餘額與異動（限站長的會員 API）；異動清單共用 [components/StoreCredit/LogList.vue](../components/StoreCredit/LogList.vue)。
