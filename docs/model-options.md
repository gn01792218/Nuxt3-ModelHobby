# 模型選項（品牌／比例／題材）

- 品牌、比例、題材的選項存在 `ModelOption` 資料表（`kind` 為 `brand`/`scale`/`theme`），後台「模型選項設定」頁（[pages/User/MyModel/ModelOptions.vue](../pages/User/MyModel/ModelOptions.vue)）可新增、改名、刪除、上下調整排序；類型（`ModelType`）仍是程式內建的 enum。
- 模型存的是選項名稱字串（`MyModel.brand`/`scale`/`theme`），不是外鍵；網址篩選參數、上架訊息、蝦皮匯出都直接用這個字串。
- 名稱檢查、保留選項、清單組合等純函式在 [utils/modelOption.ts](../utils/modelOption.ts)，測試見 [test/utils/modelOption.test.ts](../test/utils/modelOption.test.ts)：
  - 名稱去頭尾空白、合併連續空白，1~30 字、不含控制字元；同種類不能重複，每種最多 200 個。
  - 品牌照「中文_英文」習慣填在同一個名稱裡；比例一律寫成「1:數字」（蝦皮匯出會轉成「1/數字」接在商品名稱後面）。
  - 系統保留選項不存在資料表、不能新增同名、改名或刪除，位置固定：比例「無比例」（`NO_SCALE`）排最前，品牌「其他_未知品牌」（`OTHER_BRAND`）與題材「其他」（`OTHER_THEME`）排最後；程式要判斷這些值時用常數，不要寫死字串。
- 刪除：還有模型使用的選項不能刪（API 回 409，設定頁的刪除按鈕停用），要先把那些模型改成其他選項。
- 改名：API 在同一個交易裡把使用舊名稱的模型一併改成新名稱；前端再用 `renameOptionInModels` 更新 store 裡已載入的模型。
- 改名或刪除後，用舊名稱的篩選網址（例如已分享出去的 `/?brand=舊名稱`）會被當成不合法的值忽略，顯示未篩選的結果；舊名稱不保留轉址。
- 模型新增／修改 API 只接受清單裡的選項或保留選項（[server/utils/modelOption.ts](../server/utils/modelOption.ts) 的 `requireKnownModelOptions`，不在清單回 400），避免改名前就開著的表單把舊名稱存回去；修改時值沒變就不檢查，不讓清單外的舊資料擋住其他欄位。檢查與寫入模型在同一個交易裡並取選項共用鎖；新增模型頁與詳細頁的編輯彈窗送出失敗時呼叫 `useModelOptions` 的 `reloadAndFixModelOptions`：背景重新載入清單（失敗不跳通知），表單裡已不在清單的欄位換回預設（`getUnknownModelOptionFixes`，沒選的欄位不動），其他內容保留，可直接重選再送出。

## API（[server/api/model-options/](../server/api/model-options)）
- `GET /api/model-options`：公開，回傳各種類的下拉選單清單（只有名稱，含保留選項），走公開快取。
- `GET /api/model-options/admin`：限站長，回傳選項清單＋各自被幾筆模型使用（`loadModelOptionAdminData`）。
- `POST`（新增）、`PUT /[id]`（改名）、`DELETE /[id]`、`PUT /order`（調整排序，`ids` 要剛好是該種類現有的全部選項，不符回 409）：限站長，成功後都回傳更新後的後台清單。新增、改名、刪除、排序在交易內先取選項獨佔鎖（`lockModelOptions`）彼此排隊，再檢查數量上限、使用數（刪除時重新讀取選項，用最新名稱計算）與排序清單；模型新增／修改取同一把鎖的共用模式，彼此不互等，只會等選項的寫入。這些交易放寬時間上限（`MODEL_OPTION_TX_OPTIONS`），逾時（P2028）回 503「系統忙碌中，請稍後再試」（`rethrowTransactionBusy`）。
- 路徑在公開快取清除規則內（[utils/publicCachePolicy.ts](../utils/publicCachePolicy.ts)），寫入成功後前台清單與模型資料會一起更新。

## 前端
- 下拉選單清單用 [composables/useModelOptions.ts](../composables/useModelOptions.ts)（`brandOptions`/`scaleOptions`/`themeOptions`/`optionsOf`），不要再寫死選項；清單由 [plugins/model-options.ts](../plugins/model-options.ts) 在畫面產生前載入（`parallel` plugin：不擋後面的 plugin，Nuxt 仍等它完成才渲染頁面），SSR 結果隨頁面輸出，篩選條件從網址還原時就能用清單驗證。載入失敗時只剩保留選項。
- 模型表單的品牌／比例／題材欄位用 [components/ModelForm/OptionSelect.vue](../components/ModelForm/OptionSelect.vue)：下拉旁有「＋」可快速新增，新增後直接選取（送出前先重新取得清單，已有同名就直接選取不重複新增）；目前的值不在清單裡（舊資料）時也會列出（`withCurrentOption`），不會被清空。
- 新增／改名彈窗 [components/ModelOption/EditModal.vue](../components/ModelOption/EditModal.vue) 由設定頁與快速新增共用，成功後更新全站清單（`setFromAdminData`）。
- 新增模型表單打開時用 `getValidModelOptionValues` 決定品牌／比例／題材：沿用上次選的值，已被改名或刪除的換成預設（比例優先 `DEFAULT_NEW_MODEL_SCALE`、不在清單用無比例，題材用其他，品牌不選）；清單還沒載入成功時無法判斷，上次的值一律保留。
- 篩選選項來源見 [model-filter.md](model-filter.md)。

## 部署
- 建表與初始資料 SQL：[prisma/sql/model-options.sql](../prisma/sql/model-options.sql)（可重複執行），匯入原本的內建選項並補上模型已使用、但不在清單裡的值；資料表開啟 RLS 且不建 policy。
