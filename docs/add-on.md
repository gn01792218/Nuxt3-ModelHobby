# 加購活動

## 資料
- `AddOnPromotion`：站長名稱 `name`（只給站長）、買家看到的名稱 `title` 與說明、`isActive`、期間（存法同優惠券，`toCouponPeriod`）、活動商品最低金額 `minMainAmount`、活動商品 `mainListingIds`。
- `AddOnItem`：加購品、加購價 `price`、每件活動商品可加購件數 `limitPerMain`；同一個活動裡加購品不重複。
- 商品 id 不設外鍵：商品刪除或下架後仍留在活動裡，前台與計價自動略過，後台編輯視窗標成「已刪除／已下架／已售完」讓站長移除。
- 訂單快照在 `OrderItem`：`addOnQuantity`（用加購價的件數）、`addOnDiscount`（比原價少收的金額，整列合計）、`addOnTitle`（活動名稱）、`addOnPromotionIds`（判斷活動是否被訂單用過，不回給買家）；之後改活動或刪活動不影響已成立的訂單。
- 型別在 [types/addOn.ts](../types/addOn.ts)，規則與計算在 [utils/addOn.ts](../utils/addOn.ts)（前端與 server 共用，有測試），server 流程在 [server/utils/addOn.ts](../server/utils/addOn.ts)。建表 SQL：[prisma/sql/add-on-promotions.sql](../prisma/sql/add-on-promotions.sql)（部署前執行）。

## 計價規則（`calculateAddOnPricing`）
- 購物車同時有活動商品與加購品就自動用加購價，加購品從哪裡加入購物車都算。
- 每件活動商品可讓每個加購品各用加購價買 `limitPerMain` 件，超過的照原價。
- 活動商品原價小計（這個活動在購物車裡的所有活動商品）要達 `minMainAmount` 才解鎖；還差多少在回傳的 `offers` 裡。
- 同一個加購品在多個活動：各活動的件數上限合計，便宜的加購價先用。
- 以加購價買的件數不算活動商品，不會連鎖觸發其他活動；同一個活動裡的活動商品不能同時是加購品（輸入檢查會擋、計價也略過）。商品同時是 A 活動的活動商品與 B 活動的加購品時，列舉這件商品有幾件當加購品，取買家省最多的分配，省的一樣多時保留較多活動商品（解鎖進度與加購推薦才算得到它）。
- 加購價不低於商品目前售價的略過（商品改價後自動失效）；站長新增加購品或改加購價時，server 檢查要低於目前售價。
- 金額：一列實收 = 單價 × 數量 − `addOnDiscount`（`getAddOnLineAmount`）；商品總額、超商運費級距、優惠券的最低消費／百分比折扣／分攤都用加購後的金額（`calculateOrderAmounts`、[coupon.md](coupon.md)）；確認入帳時賣出價扣掉加購少收與優惠折抵（`getDiscountedUnitPrice`），毛利跟著反映。

## 流程
- 前台活動資料：`useShopAPI` 的 `useAddOnOffers`（只在瀏覽器端抓、同 key 共用，失敗照原價）；結帳頁每次載入由 `checkout-data` 一起重抓（見 [shop.md](shop.md)「購物車與訂單」），載入失敗不顯示表單。
- 購物車頁、結帳頁的計價共用 [composables/useAddOnPricing.ts](../composables/useAddOnPricing.ts)；購物車改數量或移除後，失去加購價的商品用 `getAddOnLostNotices` 在上方提示恢復原價（只顯示這次變動造成的，買家自己減少加購品件數不算）。
- 建立訂單（`createOrder`）與結帳的優惠試算（`quoteCoupons`）都在 server 依資料庫裡進行中的活動重算加購價，跟結帳頁送來的 `expectedTotal` 不同回 409。
- 已有訂單用過的活動不能刪除，只能停用；刪除時鎖住活動再檢查（`deleteUnusedAddOn`），下單時對用到的活動加共享鎖（`lockUsedAddOnPromotions`），兩者互相等待，不會刪掉剛被訂單用到的活動。

## 頁面與元件
- 站長：`/User/MyModel/AddOns` 加購活動管理（後台「商店」分組），新增/編輯 [components/AddOn/EditModal.vue](../components/AddOn/EditModal.vue)；列表期間文字用 `formatPeriodText`（與優惠券共用）。
- 活動商品的商品頁：購買按鈕下方有加購區；從商品頁或商品卡片加入購物車後都改跳加購彈窗 [components/Shop/AddOn/CartAddedModal.vue](../components/Shop/AddOn/CartAddedModal.vue)；兩者的活動資料都來自 [composables/useAddOnGroups.ts](../composables/useAddOnGroups.ts)，清單用 [components/Shop/AddOn/OfferList.vue](../components/Shop/AddOn/OfferList.vue)（有傳活動商品時「一起買」會在它還不在購物車時一併加入；購物車與結帳頁的加購推薦也用這個清單）。活動條件文字用 `describeAddOnOffer`。
- 加購品的商品頁：提示要搭配哪些活動商品才有加購價（[components/Shop/AddOn/ItemHint.vue](../components/Shop/AddOn/ItemHint.vue)，資料來自 [composables/useAddOnItemHints.ts](../composables/useAddOnItemHints.ts)）。
- 商品卡片（[components/Shop/ListingCard.vue](../components/Shop/ListingCard.vue)）：活動商品標「有加購優惠」、加購品標最低加購價（`getListingAddOnBadge`，[composables/useListingAddOnBadge.ts](../composables/useListingAddOnBadge.ts)）。
- 商店頁加購專區：所有進行中活動的活動商品與加購品（[components/Shop/AddOn/Zone.vue](../components/Shop/AddOn/Zone.vue)，資料來自 [composables/useAddOnShowcase.ts](../composables/useAddOnShowcase.ts)）。
- 購物車「加購推薦」與結帳頁「結帳前加購」：購物車裡的活動商品還能用加購價再加的件數，未達最低金額時顯示解鎖進度（[components/Shop/AddOn/Suggestions.vue](../components/Shop/AddOn/Suggestions.vue)、[UnlockProgress.vue](../components/Shop/AddOn/UnlockProgress.vue)，進度條是共用的 [components/ProgressBar.vue](../components/ProgressBar.vue)；計算在 `getCartAddOnSuggestions`，[composables/useCartAddOnGroups.ts](../composables/useCartAddOnGroups.ts) 再濾掉已加滿的商品）。
- 加購品的列共用 [components/Shop/AddOn/ItemRow.vue](../components/Shop/AddOn/ItemRow.vue)；頁面固定深色、彈窗跟著淺色/深色模式的文字顏色在 [utils/addOnTone.ts](../utils/addOnTone.ts)。
- 稀缺提示只用真實資料：剩餘件數不超過 `ADD_ON_LOW_STOCK` 顯示「僅剩 N 件」（`getAddOnStockHint`）、活動剩不到 `ADD_ON_ENDING_DAYS` 天顯示倒數（`getAddOnEndingHint`），不做假的倒數或搶購人數。
- 以上前台加購資訊都只在瀏覽器端載入，SSR 不輸出，活動載入失敗時不顯示。
- 購物車、結帳、訂單明細的每列加購說明用 [components/Shop/AddOn/LineNote.vue](../components/Shop/AddOn/LineNote.vue)、小計用 [LineSubtotal.vue](../components/Shop/AddOn/LineSubtotal.vue)；金額明細 `AmountSummary` 帶 `addOnSaving` 顯示共省多少（訂單用 `getOrderAddOnSaving`）。通知信與賣貨便開賣場資料也列出每列的加購優惠。

## 給買家看的規則文案
- 共通規則集中在 `ADD_ON_RULES`，條款頁「加購優惠」段落（`#add-on`）與「加購規則」彈窗（[components/Shop/AddOn/RulesButton.vue](../components/Shop/AddOn/RulesButton.vue)）共用 [Rules.vue](../components/Shop/AddOn/Rules.vue)；改規則時一起改這裡。
- 下單須知一條用 `ADD_ON_ORDER_NOTICE`；結帳頁訂單有加購價商品時顯示 `ADD_ON_CHECKOUT_NOTICE`。
- 共通規則不寫具體數字（件數、金額、期間以各活動標示為準），保留賣家調整、暫停活動與標示錯誤時取消訂單的權利。

## API 與權限
- 公開：`GET /api/shop/add-on-offers`（只回買家看的欄位、上架中的商品與低於售價的加購價；不含站長名稱與使用次數；走公開快取，回應前再依時間過濾）。
- 站長：`/api/shop/add-ons`（GET/POST）、`/api/shop/add-ons/[id]`（PUT/DELETE），第一行 `requireOwner`，id 用 `parsePositiveInt`；寫入成功後公開快取自動清除。
