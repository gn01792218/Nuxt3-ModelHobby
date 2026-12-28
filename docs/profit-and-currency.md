# 金額與毛利計算

- 換算成台幣一律呼叫 [composables/useExchange.ts](../composables/useExchange.ts) 的 `toTWD`，不要自己寫換算公式或寫死匯率。可傳入自訂匯率，只在幣種為人民幣時生效，留空（含清空的數字欄位）或不是正數時用預設匯率。
- 購買紀錄的成本 = 購買單價 + 追加金額（`PurchaseInfoExtraCost`，例如後來加買的蝕刻片、木甲板，不另開模型也不拆購買紀錄）：
  - 追加金額以每件計，各自可選幣種與匯率，加總後乘上數量。
  - 單件成本一律用 `useProfit` 的 `getUnitCostTWD`（追加金額加總是 `getExtraCostTWD`），毛利、統計區總花費、購買紀錄卡片、上架售價提示與售價規則都用它，不要只讀 `price`；總成本不存資料庫，由前端加總。
  - 寫入時追加金額跟著購買紀錄表單整份送出、整份取代（[server/utils/purchaseInfoExtraCost.ts](../server/utils/purchaseInfoExtraCost.ts)）；回傳購買紀錄給站長的 API 一律帶 `purchaseInfoExtraCostsInclude`，前端用回傳資料整筆取代本地資料，少帶會讓成本算錯。
  - 表單的追加金額清單是 [components/ModelForm/ExtraCostFields.vue](../components/ModelForm/ExtraCostFields.vue)，修改時用 [utils/purchaseInfoForm.ts](../utils/purchaseInfoForm.ts) 的 `toPurchaseInfoForm` 建立複本；幣種選項用 [utils/currency.ts](../utils/currency.ts) 的 `CURRENCY_OPTIONS`；送出前用 `withoutEmptyExtraCosts` 略過沒填的列。
- 後台顯示購買金額（購買單價、追加金額）用共用元件 [components/PurchasePriceText.vue](../components/PurchasePriceText.vue)：顯示原幣金額，外幣時下方加一行換算台幣。
- 依幣種顯示原始金額用 [utils/currency.ts](../utils/currency.ts) 的 `formatCurrencyPrice`；換算後可能有小數的台幣（例如成本）用 `formatRoundedTWD` 四捨五入顯示，不要在元件裡寫 `Math.round(...).toLocaleString`。
- 毛利計算/顯示一律呼叫 [composables/useProfit.ts](../composables/useProfit.ts)：
  - `getProfit`：單件成本（含追加金額）為 0 或沒有 `sellingPrice` 時回傳 `null`。單筆顯示用預設不乘數量；加總統計則改用乘上數量的模式。
  - `getModelSoldProfit`：單一模型「已賣出」購買資訊乘上數量後的毛利加總（未賣出的紀錄不計），全部算不出毛利時回傳 `null`；統計看板的已賣出毛利加總與卡片毛利都用這個。
  - `profitText(profit)`：正數補 `+` 號。
  - `profitClass(profit)`：正數紅 `text-red-500`、負數綠 `text-green-500`、0 不上色，全站固定用這個規則，不要自創配色。
- 新增相關功能時擴充這兩個 composable，不要在元件內另寫加總或正負號判斷。
- 卡片上顯示單一模型毛利（「毛利+25」，算不出時「毛利 -」）一律用共用元件 [components/MyModel/ProfitText.vue](../components/MyModel/ProfitText.vue)：
  - 「我的模型」已賣出頁籤：[Card.vue](../components/MyModel/Card.vue) 的 `status` 為已賣出時顯示。
  - 點統計區「已賣出」開啟的搜尋彈窗：store 的 `setSearchResult` 第二個參數設定 `searchShowProfit`，[SmallCard.vue](../components/MyModel/SmallCard.vue) 依此顯示；其他開窗方式不傳就預設不顯示。
