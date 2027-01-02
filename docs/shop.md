# 自營購物：上架與商品頁

- 尚未實作的部分（綠界金流與物流、現金面交、蝦皮 API 同步）規劃見 [plans/shop.md](plans/shop.md)。

## 商品（`Listing`）與庫存來源
- 一個商品綁定一筆購買紀錄（`purchaseInfoId` 唯一），庫存以該購買紀錄為準。
- 購買紀錄或模型底下有商品（不論商品狀態）時，刪除 API 回 409 要求先到賣場管理刪除商品，讓刪除一律走商品的保留數量檢查與 R2 清檔；不要依賴資料庫的 cascade 連帶刪除商品。前端刪除流程要等 API 成功才清 R2 圖片。
- 狀態為未組裝、已組裝、完成品的購買紀錄能上架（未入庫、已賣出不行），清單是 [utils/shopListing.ts](../utils/shopListing.ts) 的 `LISTABLE_STATUSES`，判斷一律呼叫 `canListPurchaseInfo`，不要用 `isInStatus`（它的未組裝分類包含未入庫）。
- 剩餘可買數量一律呼叫 `getListingAvailable`：以購買紀錄目前件數為上限、扣掉 `reserved`，購買紀錄變成不可上架的狀態時為 0；是否可購買用 `isListingPurchasable`。
- 上架/編輯的欄位檢查（售價正整數、數量不低於 `reserved`；狀態為上架中時數量不超過購買紀錄件數且購買紀錄狀態必須可上架）寫在 `validateListingInput`，前端表單與 server API 共用；非上架中不檢查件數上限，購買紀錄拆分後仍能下架。
- 回饋模幣（`Listing.coinReward`，每件）：空白（null）依全站回饋比例、0 不回饋、其他為固定枚數；上架彈窗、批次上架、批次編輯都有這個欄位，留空時的提示用 `getCoinRewardPlaceholder`（依目前售價試算枚數），輸入框轉值用 `parseCoinRewardInput`，檢查併在 `validateListingInput`（0～`COIN_AMOUNT_MAX` 的整數），server 的三個解析函式另外用 `readCoinAmount` 擋不合法輸入。`coinReward` 是公開欄位（前台要算回饋），全站比例與訂單回饋規則見 [coin.md](coin.md)。
- 上架彈窗編輯既有商品時保留原狀態（已售完的商品選單多一個已售完），不要把狀態預設回上架中。
- 商品標題用 `getListingTitle`（自訂標題 → `getModelDisplayName`）。
- 商品狀況文字（`ListingConditionText`）依購買紀錄狀態各設一段（富文本、不開放插圖），同狀態的商品共用；在賣場管理的「賣場設定 → 商品狀況文字」設定（[components/Shop/ConditionTextModal.vue](../components/Shop/ConditionTextModal.vue)），存檔內容空白即刪除該狀態設定。沒設定的狀態在商品頁不顯示「商品狀況」。公開明細 API 依購買紀錄**目前**狀態帶出 `conditionText`；後台共用 [composables/useListingConditionTexts.ts](../composables/useListingConditionTexts.ts)，API 在 `/api/shop/conditions`，限 owner。
- 上架/編輯彈窗、批次上架、批次編輯、賣出商品都用 [components/Shop/PurchaseCostHint.vue](../components/Shop/PurchaseCostHint.vue) 顯示該購買紀錄的單件購買成本（購買單價＋追加金額，四捨五入，有追加金額時列出每一項），上架、批次上架／批次編輯的售價規則、賣出商品的毛利一律用 [composables/usePurchaseUnitPrice.ts](../composables/usePurchaseUnitPrice.ts) 的 `getPurchaseUnitPriceTWD`（從 store 的 `myModelList` 依購買紀錄 id 取、換算台幣），不要為此讓商品 API 帶出進價。
- 賣場管理的「已上架」商品卡片與「可上架」購買紀錄都有「查看模型」連到後台模型頁（`getModelAdminPath`，同分頁開啟，回上一頁保留分頁與篩選）；已上架卡片另有「查看商品頁」連到前台商品頁（只限上架中）。
- 賣場管理的列表多選（可上架的批次上架、已上架的批次編輯與匯出蝦皮 Excel）共用 [composables/useTabSelection.ts](../composables/useTabSelection.ts)（勾選跨子分頁累積，「全選此分頁」只選目前子分頁篩選後的項目；點整張卡片/整列也能切換勾選，用 `toggleByClick`，點到卡片內的按鈕、連結或選取文字時不切換）與工具列 [components/Shop/SelectionToolbar.vue](../components/Shop/SelectionToolbar.vue)，新增多選動作時沿用。
- 批次上架：賣場管理「可上架」勾選後按「批次上架」開 [components/Shop/BatchListingModal.vue](../components/Shop/BatchListingModal.vue)。
  - 描述與狀態（上架中／已下架）整批共用；描述不開放插圖，避免刪除其中一個商品時清掉其他商品共用的描述圖。
  - 售價、數量（預設帶滿件數）、回饋模幣（預設空白＝依全站比例）、僅限面交、同時掛蝦皮逐筆設定；上方的僅限面交／同時掛蝦皮勾選會套用到全部，「全部清空＝依全站比例」清掉各筆的回饋模幣。
  - 售價可用規則一鍵帶入：購買成本 × 倍率或 + 固定金額、四捨五入，計算用 [utils/priceRule.ts](../utils/priceRule.ts) 的 `applyPriceRule`；沒有購買成本的那筆手填。
  - 勾「同時掛蝦皮」的那筆可填蝦皮售價，留空依加價規則計算（見下方「外部平台售價」）。
  - 不帶標題與實拍照（標題顯示展示名稱、商品圖照 `getListingImages` 規則退回），要補請上架後逐筆編輯。
  - 能建的先建：前端與 server 都逐筆用 `validateListingInput` 檢查（單筆轉換用 `toBatchListingForm`），合法的建立、不合法的留在彈窗顯示原因。一次最多 `MAX_BATCH_LISTINGS` 筆。
- 批次編輯：賣場管理「已上架」勾選後按「批次編輯」開 [components/Shop/BatchEditListingModal.vue](../components/Shop/BatchEditListingModal.vue)。
  - 售價、蝦皮售價、數量、回饋模幣、狀態、僅限面交、同時掛蝦皮逐筆設定，各筆帶入目前的值；上方共用設定可一鍵套用到全部（含「回饋模幣全部清空＝依全站比例」）。標題、實拍照、影片不在批次範圍。
  - 售價規則可選依購買成本或依目前售價（儲存前的售價），共用 `applyPriceRule`；依目前售價的固定金額可輸入負數。
  - 已售完的商品狀態維持已售完（`toBatchEditListingForm`），其他欄位照改。
  - 勾「取代全部商品描述」才會改描述，整段換成同一段（不開放插圖）；儲存成功後，舊描述中編輯器上傳、且沒被任何商品／完成資訊描述、常用上架訊息、商品狀況文字引用的插圖從 R2 刪除（server 用 `findUnreferencedDescriptionImages` 判斷後回傳，前端刪檔）。
  - 能存的先存，不合法的留在彈窗顯示原因；儲存成功的從彈窗隱藏，不影響列表勾選。
- 匯出蝦皮批次上架 Excel：賣場管理「已上架」勾選後按「匯出蝦皮 Excel」開 [components/Shop/ShopeeExportModal.vue](../components/Shop/ShopeeExportModal.vue)。
  - 蝦皮範本第 2 列含賣場專屬資訊，不自己產生檔案：使用者從蝦皮「我的商品 > 批次工具 > 新增商品」下載空白範本（.xlsx），在「蝦皮匯出設定」選擇後存進資料庫（[components/Shop/ShopeeTemplateField.vue](../components/Shop/ShopeeTemplateField.vue)，選檔即存、可更換或刪除），匯出時讀出在瀏覽器裡用 [utils/shopeeWorkbook.ts](../utils/shopeeWorkbook.ts) 的 `fillShopeeTemplate` 從第 7 列填入後下載；範本不放 R2、不放進 repo；exceljs 只在讀寫範本時動態載入。
  - 範本存 `ShopeeExportTemplate`（全站一筆、id 固定 1），API 在 `/api/shop/shopee-export-template`（`GET` 只回檔名與儲存時間（包成 `{ template }`，沒儲存過為 null）、`GET /file` 回 base64 檔案內容且不快取、`PUT` 儲存、`DELETE` 刪除），讀寫都限 owner、寫入不清公開快取；儲存前瀏覽器用 `validateShopeeTemplate` 檢查格式，伺服器用 [utils/shopeeTemplateFile.ts](../utils/shopeeTemplateFile.ts) 的 `parseShopeeTemplateUpload` 檢查副檔名、大小上限（`SHOPEE_TEMPLATE_MAX_BYTES`）與 xlsx 檔頭。
  - 欄位依範本第 1 列代碼對應、物流欄位依第 3 列名稱對應（`resolveShopeeTemplateColumns`），範本改版缺欄位時擋下並提示重新下載後到設定更換。
  - 每筆要填的內容與檢查規則在 [utils/shopeeExport.ts](../utils/shopeeExport.ts) 的 `buildShopeeExportPlan`：售價為蝦皮售價（`getPlatformPrice`）、名稱為本站標題結尾加斜線格式比例（`getShopeeTitle`，例如 1/72；無比例或標題已含該比例時不加，本站標題不受影響）、描述只放上架描述轉純文字、不附加模型資訊（`buildShopeeDescription`，超過 3000 字截短）、主商品貨號為本站商品貨號（`getListingSku`，`MH-{商品id}`）、庫存為可買數量、圖片照 `getListingImages` 轉公開網址最多 9 張，都沒有時退回模型主圖當主商品圖片（`getShopeeImageUrls`）、危險物品一律填 No；規格、重量、尺寸等其他欄位留空，商品屬性（例如限制級商品、材質、保固、商品保存狀況）不在基礎模板內，要到蝦皮補。
  - 略過不匯出：沒勾「同時掛蝦皮」、名稱（含結尾比例）不是 10～60 字、描述不到 3 字、蝦皮售價超出蝦皮範圍、可買數量為 0；照樣匯出但提醒：本站非上架中、沒手填蝦皮售價也沒設加價規則（以本站售價匯出）、描述被截短、沒有圖片（連模型主圖都沒有）、主圖片與同一份匯出的其他商品重複（蝦皮規定主圖片不可重複，第二筆起留空）。
  - 分類代碼、預設開啟的物流與蝦皮加價規則存 `ShopeeExportSetting`（全站一筆、id 固定 1；加價規則拆成 `priceRuleMode`/`priceRuleValue` 欄位，轉換用 `normalizeShopeeExportSetting`、`toShopeeExportSettingData`），在「賣場設定 → 蝦皮匯出設定」編輯（[components/Shop/ShopeeExportSettingModal.vue](../components/Shop/ShopeeExportSettingModal.vue)）；分類留空代表讓蝦皮推薦，物流至少一種、只能選 `SHOPEE_CHANNELS`。API 在 `/api/shop/shopee-export-setting`，讀寫都限 owner。
- 外部平台售價（目前只有蝦皮）：電商平台有手續費等成本，售價與本站分開。
  - 每個平台在 `Listing` 上一組欄位（同時掛該平台、手填售價，例如 `alsoOnShopee`/`shopeePrice`），加價規則放該平台的匯出設定；平台列在 `SalesPlatform`，欄位對應集中在 [utils/platformPrice.ts](../utils/platformPrice.ts) 的 `PLATFORM_LISTING_FIELDS`。新增平台時加欄位、對應表一行、該平台的加價規則與表單欄位，計算與前台比價不用改。
  - 實際售價一律用 `getPlatformPrice`：手填優先 → 加價規則（本站售價 × 倍率 1～10 或 + 正整數固定金額，四捨五入，二選一）→ 與本站售價相同。手填留空存 null，之後改本站售價或規則會跟著變。
  - 規則與手填售價的檢查用 `validatePlatformPriceRule`、`validatePlatformPriceInput`（後者已包含在 `validateListingInput`），表單字串轉換用 `parsePlatformPriceInput`，規則說明文字用 `describePriceRule`。
  - 上架彈窗、批次上架彈窗勾同時掛蝦皮時顯示蝦皮售價欄（提示留空時的計算結果）；賣場管理列表顯示蝦皮售價並標示「依規則」。後台取得蝦皮匯出設定共用 [composables/useShopeeExportSetting.ts](../composables/useShopeeExportSetting.ts)，設定彈窗儲存後用 `setSetting` 更新。
  - 前台比價：公開 API 只帶 `platformPrices`（有同時掛該平台且售價高於本站的平台售價），不帶手填售價與加價規則；顯示一律用 [components/Shop/PlatformSaving.vue](../components/Shop/PlatformSaving.vue)（`detail` 商品明細；`card` 商品卡片與模型卡片販售中按鈕上方；`chip` 跑馬燈小卡、熱門排行列與輪播卡牌）；熱門排行的項目由 [utils/highlight.ts](../utils/highlight.ts) 帶 `compare`（模型項目取 `getSaleListing` 那件商品），省下金額與百分比用 `getPlatformSaving`（以售價最高的平台計算、百分比無條件捨去）。
- 賣場管理的設定收在標題列右側的「賣場設定」齒輪選單，分兩組：上架（常用上架訊息、商品狀況文字、蝦皮匯出設定）與交易（取貨與運費、收款帳號、聯絡資訊）；每組第一項是不能點的分組標題（`groupLabel`），「取貨與運費」項目下方標出暫停中的取貨方式；新增設定時加進選單的 `shopSettingItems` 對應的組別，不另外散放在頁面上或另開後台頁面。
- 我的模型詳細頁的每張購買紀錄卡片也能上架（[components/ModelDetial/PurchaseInfo/Card.vue](../components/ModelDetial/PurchaseInfo/Card.vue)），只對 owner 顯示：已有商品時不論商品狀態都顯示商品狀態標籤＋「編輯商品」，沒有商品時只有可上架的狀態才顯示「上架」；共用同一個上架彈窗 [components/Shop/ListingFormModal.vue](../components/Shop/ListingFormModal.vue)。
- 商品狀態標籤顏色一律用 `getListingStatusBadgeColor`。

## 賣出商品
- 賣場管理「上架中／已下架」的商品卡片，以及我的模型詳細頁有商品的購買資訊卡片，有可賣件數時顯示「賣出商品」，共用彈窗 [components/Shop/SellListingModal.vue](../components/Shop/SellListingModal.vue)；API 為 `POST /api/shop/listings/[id]/sell`（限 owner）。
- 賣出時可一併記手續費與賣出備註（規則見 [profit-and-currency.md](profit-and-currency.md)），預估毛利扣掉手續費。
- 計算與檢查都在 [utils/shopSale.ts](../utils/shopSale.ts)，前端與 server 共用：
  - 可賣件數用 `getSellableQuantity`：已售完為 0，其餘同前台可買數量（`getListingAvailable`），已下架的商品也能賣。
  - 表單檢查用 `parseSaleInput`：賣出欄位沿用購買紀錄白名單 `parsePurchaseInfoInput` 的規則，另檢查數量、通路、日期必填。
  - 結果用 `planSale`：部分賣出時拆一筆已賣出的購買紀錄（沿用 `splitPurchaseInfo`，對應的完成資訊一起帶過去）並扣商品數量；全部賣出時原紀錄整筆改成已賣出（拆分規定原紀錄至少留 1 件）。賣完時商品改成已售完且數量不動，原紀錄若還有未賣的件數可直接重新上架；剩下的件數都被其他訂單保留時不算賣完，那些訂單取消或逾期後件數會回到前台。
- 賣價是單價，預設值用 `getDefaultSalePrice`：選蝦皮帶蝦皮售價（手填或依加價規則），其他通路帶本站售價；手動改過就不再跟著通路變，可按「改回預設售價」。商品同時掛蝦皮、但不是在蝦皮賣出時提醒到蝦皮調整庫存。
- 購買紀錄拆分與商品數量更新寫在 [server/utils/listingSale.ts](../server/utils/listingSale.ts) 的 `applyListingSale`，手動賣出與訂單確認入帳共用，不要另外複製一份。
- server 在同一個 interactive transaction 內處理，購買紀錄與商品都用條件式更新（件數、狀態、數量、保留數量與讀取時相同才改），被搶先修改就回 409（部分賣出時傳讀到的件數與狀態給 `splitPurchaseInfo` 一起比對）；回傳更新後的商品與異動的購買紀錄。
- 開啟賣出彈窗與成功後同步本地商品、購買紀錄用共用 composable [composables/useSellListing.ts](../composables/useSellListing.ts)，呼叫端只提供要同步的商品列表與購買紀錄列表。
- 賣出通路記在購買紀錄的 `sellingChannel`（本站、蝦皮、面交、其他，代碼見 `SellingChannel`，null 為未記錄）與 `sellingChannelNote`（「其他」的說明，選填、最多 50 字，通路不是其他時一律清空，部分更新時只能跟通路一起送）；顯示用 `getSellingChannelLabel`，購買資訊卡片顯示、修改視窗可改。只在後台使用，不公開。

## API 與權限
- 公開：`GET /api/shop/listings`（只回上架中且有剩餘數量，可帶 `modelId`）、`GET /api/shop/listings/[id]`（已下架回 404）。`/api/shop/listings` 有 CDN 快取，只給展示用途；購物車、運費設定等要用剩餘數量判斷的地方改抓內容相同、不走 CDN 快取的 `GET /api/shop/live-listings`（結帳頁由 `checkout-data` 一起回傳）。回傳前一律經 `toPublicListing` 拿掉 owner 內部欄位（`purchaseInfoId`、`alsoOnShopee`、`shopeePrice`）並帶上 `platformPrices`（加價規則用 `platformPriceRuleQuery` 與商品放同一個 `$transaction` 查詢、`toPlatformPriceRules` 轉換）；新增公開商品 API 時比照處理。列表用 `publicListingSummarySelect` 明確列出欄位、不帶富文本描述（型別 `PublicListingSummary`），描述只在明細 API 回傳（型別 `PublicListing`）；只用列表資料的元件、composable 型別用 `PublicListingSummary`，不要在列表畫面讀 `description`。
- owner：`GET /api/shop/admin/listings`（可帶 `modelId` 只取該模型的商品）、`POST`/`PUT`/`DELETE /api/shop/listings`、`POST /api/shop/listings/batch`（批次上架，回傳 `created` 與 `failed`）、`PUT /api/shop/listings/batch`（批次編輯，回傳 `updated`、`failed` 與可刪的舊描述插圖），第一行呼叫 `requireOwner`；有 `reserved` 時不能刪除。
- 回傳的關聯資料統一用 [server/utils/shopListing.ts](../server/utils/shopListing.ts) 的 `listingInclude`，購買紀錄只帶 `id`/`status`/`amount`，不外流進價；表單解析與描述 HTML 清洗用 `parseListingBody`，批次上架用 `parseBatchListingBody`（欄位白名單、描述只清洗一次、狀態限上架中／已下架、筆數上限、購買紀錄不可重複），批次編輯用 `parseBatchEditListingBody`（同樣的限制，商品不可重複，沒帶描述代表不改）。
- 前端呼叫集中在 [composables/api/useShopAPI.ts](../composables/api/useShopAPI.ts)：首頁區塊、商品列表、明細走 `useFetchApi`（SSR），其餘用 `fetchApiBase`。

## 頁面與元件
- `/shop` 列表、`/shop/[listingId]` 明細、首頁 [components/Home/ShopSection.vue](../components/Home/ShopSection.vue)、`/User/MyModel/Shop` 賣場管理、`/terms`、`/privacy`，購物車與訂單頁面見「購物車與訂單」；頁首主選單有「商店」、右上角有購物車圖示，頭像選單有會員的「我的訂單」，頁首「後台」選單有 owner 的「賣場管理」「訂單管理」。
- 商品描述常用訊息範本（`ListingTemplate`）：賣場管理頁「賣場設定」裡的「常用上架訊息」按鈕開啟列表彈窗 [components/Shop/TemplateListModal.vue](../components/Shop/TemplateListModal.vue) 新增/編輯/刪除，上架彈窗可新增/編輯並點選插入描述游標位置（沒點過編輯區時加在最後）；插入列是共用元件 [components/Shop/TemplateInsertBar.vue](../components/Shop/TemplateInsertBar.vue)（單筆與批次上架彈窗共用）；清單共用 [composables/useListingTemplates.ts](../composables/useListingTemplates.ts) 的同一份清單，編輯彈窗為 [components/Shop/TemplateEditorModal.vue](../components/Shop/TemplateEditorModal.vue)。插入的是內容複本，改/刪範本不影響已上架商品；範本不開放插圖，避免刪商品時清掉範本共用的圖片。API 在 `/api/shop/templates`，限 owner。
- 賣場管理用外層分頁切換「已上架／可上架」（預設已上架），兩個分頁內再各自依狀態分子分頁；外層與子分頁的數量都是篩選後筆數。
- 已上架的商品依狀態分「上架中／已下架／已售完」子分頁（預設上架中，分頁內依建立時間新到舊）；商品不論狀態都佔用其購買紀錄，刪除商品後該購買紀錄才回到「可上架」。
- 可上架的購買紀錄依購買紀錄狀態分「已組裝／未組裝／完成品」子分頁（預設已組裝）；資料來自 store 的 `myModelList`，不另打 API。
- 已上架與可上架共用同一個 `ModelFilterPanel` + `useModelFilter`，選項列兩邊模型的聯集（切換分頁時選項與已選條件不變）；品牌/類型/比例/題材比對模型，關鍵字比對模型欄位，商品另外比對商品標題。
- 賣場管理的篩選與分頁都放進網址：篩選參數不加前綴，外層分頁用 `tab`、子分頁用 `listing-tab`、`listable-tab`（值為分頁名稱，預設分頁不寫進網址）。
- 模型有上架中商品時，展示頁顯示「此模型販售中」按鈕、模型卡片（[components/MyModel/GalleryCard.vue](../components/MyModel/GalleryCard.vue)，首頁、探索更多、搜尋、我的收藏共用）底部顯示「販售中 NT$xxx」按鈕，多件時都連到最低價那件；判斷一律用 [composables/useSaleListings.ts](../composables/useSaleListings.ts) 的 `getSaleListing`（沿用 `useListings` 的公開列表，各處共用同一份資料），不要各自打 API 查。
- 公開列表的前端快取在 [composables/api/useShopAPI.ts](../composables/api/useShopAPI.ts)：首頁、商店、模型卡片共用 `useListings`（同一個 key，SSR 只抓一次；不 await，瀏覽器端換頁不等資料，SSR 仍輸出完整內容），5 分鐘內抓過就沿用（`getFreshListings`，可沿用 `LISTINGS_KEYS` 任一份）；購物車用 `useCartListings` 每次重抓，商品明細與結帳也一律重抓。下單、訂單動作、站長新增／修改／刪除／賣出商品成功後呼叫 `invalidateListingsCache`，之後換頁就會重抓；新增會改變商品剩餘數量的前端操作時也要呼叫。
- 商品頁標題旁的收藏按鈕就是收藏對應的模型（沿用 `FavoriteButton`，模型取自 store 的 `allModelList`），與展示頁共用收藏數，也是「大家都想買」的排序依據；商品沒有獨立的收藏。
- 首頁「出清中」區塊 [components/Home/ShopSection.vue](../components/Home/ShopSection.vue) 由 [components/MyHeader/index.vue](../components/MyHeader/index.vue) 在首頁渲染：手機放在輪播圖上方，md 以上絕對定位疊在輪播圖上緣（不放在 `pages/index.vue`），用 `GlowBorder` 外框包住無限跑馬燈，列出全部上架中商品（最新上架在前，數量少時重複補滿一輪），滑鼠移入/按住/鍵盤聚焦時暫停；卡片用橫向小卡 [components/Shop/ListingMiniCard.vue](../components/Shop/ListingMiniCard.vue)。
- 首頁「熱門排行」有「大家都想買」頁籤列出上架商品，規則見 [favorites.md](favorites.md)。
- 需要在卡片上標示「這款模型正在出清、可點去商品頁」時用 [components/SaleRibbon.vue](../components/SaleRibbon.vue)（`corner` 斜掛卡片右下角，外層要 `relative` + `overflow-hidden`；`chip` 用於窄空間的列），不要另外做標籤樣式。
- 商品頁底部「更多商品」依同類別、同品牌、同比例、同題材分區列出其他上架商品（[utils/relatedListings.ts](../utils/relatedListings.ts) 的 `pickRelatedListings`，各隨機取 8 筆、排除目前商品，讓每個商品都有曝光機會），四區都沒有時改列「其他商品」（`pickOtherListings`）；資料用 `useRelatedListings`（lazy，不擋換頁），5 分鐘內抓過公開列表（列表頁、首頁、購物車、上一個商品頁）就沿用，超過才重抓，判斷用 [utils/freshCache.ts](../utils/freshCache.ts) 的 `pickFreshCache`。
- 商品頁明細（`useListing`）是 lazy、不 await：換頁時立刻切到商品頁並顯示骨架畫面 [components/Shop/ListingDetailSkeleton.vue](../components/Shop/ListingDetailSkeleton.vue)，商品頁版面有變動時骨架跟著調；錯誤不跳通知，由頁面顯示（404 顯示已下架、其他錯誤可重新載入）。
- SSR 頁面需要隨機時，用 `useState` 包 `createRandomSeed` 產生隨機種子（伺服器產生、隨頁面傳到瀏覽器）再用 `seededPick` 洗牌（都在 [utils/seededRandom.ts](../utils/seededRandom.ts)），不要直接 `Math.random()` 排序，避免伺服器與瀏覽器結果不一致。
- 商品要顯示收藏或依收藏數處理時，用 `getListingFavoriteModel` 取 store 中帶收藏的模型，不要各自重寫查找邏輯。
- 展示頁的販售中按鈕用 [components/Shop/SaleButton.vue](../components/Shop/SaleButton.vue)。
- 商品卡片 [components/Shop/ListingCard.vue](../components/Shop/ListingCard.vue) 用於 `/shop` 列表；列表篩選沿用 `useModelFilter`（先篩模型再保留對應商品，選項只列目前分頁上架商品實際有的值），排序用 `sortListings`；完全沒有商品時隱藏篩選區，只顯示「目前沒有商品」。
- `/shop` 列表分成全部、組裝模型、完成品模型/公仔、場景與配件四個分頁（`CountTabs`，放在商品框內篩選區上方，只切換商品卡片），分類一律用 [utils/shopCategory.ts](../utils/shopCategory.ts) 的 `getListingCategory`：模型類型是場景與配件／工具／顏料一律歸場景與配件；其餘購買紀錄狀態是已組裝／完成品、或類型是成品模型／公仔手辦歸完成品；剩下的是組裝模型。分頁數量依目前篩選條件計算（`countShopTabs`），分頁記在網址 `tab`（英文代碼 `kit`／`finished`／`accessory`，全部不寫進網址）。完成品分頁在篩選區有「只看公仔手辦」快速篩選，直接套用類型篩選（分頁裡沒有公仔手辦時不顯示），切到其他分頁時自動取消。
- 前台的模幣回饋一律用 `getListingCoinReward`（商品設定與全站比例取自 `useSiteSettings`）計算，0 枚不顯示，圖示與數字用 `CoinAmount`：商品卡片在售價下方與剩餘件數同一行（不佔左上角標籤位置，放不下換行）、商品頁在售價旁標「回饋 N 模幣（訂單完成後入帳）」；購物車用 `calculateOrderCoinReward` 以加購後金額試算（優惠券與模幣折抵當 0），用 `CoinRewardNote` 的 `estimate` 顯示，結帳頁與下單時以最新設定為準。
- 商店頁（`/shop` 開頭）不顯示頁首的「藝廊搜尋」，商品搜尋只用篩選區的關鍵字，見 [components/MyHeader/index.vue](../components/MyHeader/index.vue)。
- 實拍照上傳到 `StorageBucket.model_finish_info_images`（檔名前綴 `shop_listing_img`），顯示用 `getModelFinishImagePublicUrl`。刪除商品或移除照片時一併清 R2（含描述內嵌圖）。
- 商品圖片一律用 [utils/shopListing.ts](../utils/shopListing.ts) 的 `getListingImages`：實拍照 → 購買紀錄對應的完成資訊照片；都沒有時代表圖退回模型主圖 → 佔位圖（`ModelCoverImage` 傳 `finish-fallback="false"`），不准用模型的其他完成作品（`finish_infos[0]`），避免未組裝或別台的完成照被當成這件商品。商品 API 與對應 API（`PUT /api/myModels/PurchaseInfo/{id}/finish-info`）回傳的對應完成資訊都是 `LinkedFinishInfo`（[types/shop.ts](../types/shop.ts)）：id、照片、影片，以及給標題與分享文字用的作者（`creatorId`、`authorName`，規則見 [creators.md](creators.md)）；後台對應成功後用回傳值整筆換掉本地商品的 `finishInfo`。
- 完成資訊與購買紀錄一對多：對應記在購買紀錄的 `PurchaseInfo.finishInfoId`（可不填、完成資訊刪除時自動清空），同一件完成作品的多件拆成多筆購買紀錄各自記賣價時，都對應同一筆完成資訊；拆分時新紀錄沿用原紀錄的對應。前端讀對應一律用 [utils/finishInfo.ts](../utils/finishInfo.ts) 的 `getPurchaseInfoFinishInfoId`（站長版購買紀錄帶 `finishInfoId`，商品的購買紀錄帶 `finishInfo`）。
  - 完成資訊新增/修改表單用勾選清單多選對應的購買紀錄（[components/ModelDetial/FinishInfo/PurchaseInfoSelect.vue](../components/ModelDetial/FinishInfo/PurchaseInfoSelect.vue)，已對應其他完成資訊的也能勾、會標示目前對應哪筆），送出 `purchaseInfoIds`；server 用 [server/utils/finishInfo.ts](../server/utils/finishInfo.ts) 的 `assertPurchaseInfosLinkable` 檢查同模型、`syncFinishInfoPurchaseInfos` 在同一個 transaction 內改寫對應（沒帶 `purchaseInfoIds` 不更動）；成功後前端用 `applyFinishInfoPurchaseInfoIds` 同步本地購買紀錄。
  - 也能從購買紀錄這一側設定：共用元件 [components/ModelDetial/PurchaseInfo/FinishInfoLinkSelect.vue](../components/ModelDetial/PurchaseInfo/FinishInfoLinkSelect.vue)（傳入目前對應的完成資訊 id，選了立即存，模型所有完成資訊都可選，成功後呼叫端同步本地購買紀錄與商品的 `finishInfo`），API 為 `PUT /api/myModels/PurchaseInfo/{id}/finish-info`（限 owner，`linkFinishInfoToPurchaseInfo` 檢查同模型）。
  - 放在我的模型詳細頁的購買資訊卡片（owner、模型有完成資訊時），以及賣場管理商品卡片與上架彈窗：沒實拍照又沒對應時用 `shouldSuggestFinishInfoLink` 判斷是否提醒。賣場管理需要的完成資訊名稱由 owner 專用的 `ownerListingInclude` 帶出。
- 我的模型詳細頁的購買資訊卡片顯示對應的完成資訊（`getLinkedFinishInfo`、`getFinishInfoLabel`）；商品頁有對應完成照時「看這件商品的完成作品」連到展示頁的 `#finish-完成資訊id` 錨點，否則連到整個模型的完成作品。
- 商品描述插圖的清檔沿用 `useDescriptionImageCleanup`（規則見 [finish-info-description.md](finish-info-description.md)），刪除商品時也只刪編輯器上傳的描述圖。
- 商品沒上傳實拍照時，顯示的是模型既有的完成照/主圖（直接引用 DB 路徑），不會另外複製上傳；這些共用圖片在任何商品流程都不能刪。
- 僅限面交（`meetupOnly`）的商品頁不顯示超商運費表，改顯示一句面交取貨說明。
- 下單須知 `OrderNotice` 用 `methods` 傳要說明的取貨方式（商品頁傳這件商品能選的方式、結帳頁傳目前選的方式），只列這些方式相關的條目（超商寄送、賣貨便、面交、匯款各自的條目）；新增某種取貨方式專用的條目時同樣依 `methods` 判斷。條款頁不傳，維持完整內容。
- 下單須知 [components/Shop/OrderNotice.vue](../components/Shop/OrderNotice.vue) 與運費表 [components/Shop/ShippingFeeTable.vue](../components/Shop/ShippingFeeTable.vue) 是明細頁、條款頁、結帳頁共用的唯一來源，文案裡的數字從 `SHOP_RULES` 帶入、運費表的費率取自後台運費設定（見「運費」）；運費表文字顏色沿用外層，深色頁面與彈窗都能用。
- 服務條款內容 [components/Shop/TermsContent.vue](../components/Shop/TermsContent.vue) 由 `/terms` 與結帳頁的條款彈窗 [components/Shop/TermsModal.vue](../components/Shop/TermsModal.vue) 共用；結帳頁點「服務條款」開彈窗不離開頁面，按「我同意」會勾選同意框，彈窗裡的連結另開新分頁。

## 聯絡賣家
- 聯絡資訊存 `ShopContactInfo`（LINE ID、Email、電話、聯絡購買訊息開頭 `buyMessage`；全站一筆、id 固定 1），在賣場管理「賣場設定 → 聯絡資訊」編輯（[components/Shop/ContactInfoModal.vue](../components/Shop/ContactInfoModal.vue)）。
- 欄位整理與檢查用 [utils/shopContactInfo.ts](../utils/shopContactInfo.ts)：`normalizeContactInfo` 整理輸入、`validateContactInfo` 前後端共用（全部留空即清除設定、訊息開頭限 `BUY_MESSAGE_MAX_LENGTH` 字）、是否有設定一律用 `isContactInfoConfigured`（至少一種聯絡方式，只填訊息開頭不算）。
- 聯絡賣家彈窗會帶入一段唯讀、可複製的聯絡訊息（Email 連結同時預填主旨與內文），組法集中在 [utils/contactMessage.ts](../utils/contactMessage.ts)：開頭＋商品/模型資料＋「數量：」「取貨方式：面交」。
  - 商品頁聯絡購買用 `buildListingBuyMessage`：開頭為 `buyMessage`，留空用 `DEFAULT_BUY_MESSAGE`；附商品名稱、售價、品牌、商品貨號（`getListingSku`，與蝦皮主商品貨號相同）、商品頁網址；剩餘可買數量（`getListingAvailable`）只有 1 件時數量直接帶 1。
  - 展示頁詢問是否能販售用 `buildModelInquiryMessage`：開頭固定 `INQUIRY_MESSAGE`；附模型展示名稱、品牌、展示頁網址。
- API：`GET /api/shop/contact-info` 需登入（未登入 401），`PUT` 限 owner；聯絡資訊不放進公開 API 或 SSR 內容，公開明細 API 只帶 `hasContactInfo` 布林。
- 商品頁購買主按鈕是「加入購物車」（見下方「購物車與訂單」），旁邊的次要按鈕「聯絡賣家詢問」用 [components/Shop/ContactBuyButton.vue](../components/Shop/ContactBuyButton.vue)，`hasContactInfo` 為 true 才顯示，給下單前想先詢問的買家；已售完改顯示 disabled 的「已售完」按鈕。點按鈕開彈窗時才抓資料。
- 聯絡賣家彈窗共用 [components/Shop/ContactSellerModal.vue](../components/Shop/ContactSellerModal.vue)（標題、說明文字與組聯絡訊息的函式依情境傳入，含登入檢查、聯絡訊息與聯絡方式複製、防詐聲明），商品頁與展示頁的「聯絡賣家詢問」都用它，不要各自重寫。未登入時說明為什麼要登入（防冒充賣家詐騙）並附可展開的防詐聲明，「前往登入」用 `getLoginRoute` 帶上目前頁面，登入後跳回。
- 交易安全與防詐聲明 [components/Shop/AntiFraudNotice.vue](../components/Shop/AntiFraudNotice.vue) 是聯絡賣家彈窗、商品明細頁、條款頁共用的唯一來源，調整文案只改這裡。

## 購物車與訂單
- 付款方式由取貨方式決定（`getPaymentMethod`，存在 `Order.paymentMethod`）：面交、7-11 交貨便、全家店到店一律銀行轉帳（面交也要先匯款，不收現金）；取貨方式選 7-11 賣貨便時在賣貨便線上付款，規則見下方「7-11 賣貨便」。站長確認收款後才出貨或面交。
- 購物車存瀏覽器 localStorage（[composables/useCart.ts](../composables/useCart.ts)，[plugins/cart.client.ts](../plugins/cart.client.ts) 在畫面掛載後讀回，SSR 時為空；加入、改數量、移除前若還沒讀回會先讀，避免空購物車蓋掉已存的內容），未登入也能加入；存商品 id、數量與加入時的商品名稱（只在瀏覽器用來提示已下架、刪除的商品是哪一件，不送到 server），計算與檢查用 [utils/cart.ts](../utils/cart.ts)：讀回時用 `normalizeCart` 清洗、加入用 `addCartItem`（最多到剩餘可買數量）、顯示前用 `reconcileCart` 對最新的公開商品列表核對（買不到的移除、數量超過的調降）。
  - 購物車頁與結帳頁（含送出失敗重抓資料後）的核對共用 [composables/useCartReconcile.ts](../composables/useCartReconcile.ts)：公開列表只有買得到的商品，查不到的再問購物車狀態 API `GET /api/shop/cart-status`（不快取，判斷規則 `getCartListingStatus`），分成「被搶先下單」（上架中、剩下的件數都被待付款訂單保留）與「已售完或下架」；每次核對後購物車內容或名稱有變就寫回，舊購物車也會補上名稱。
  - 頁面上方用 [components/Shop/CartAdjustedNotice.vue](../components/Shop/CartAdjustedNotice.vue) 逐行列出商品名稱（文字由 `getCartAdjustedNotices` 產生，每次核對重設）；被搶先下單的商品另外說明對方逾期未付款會重新開放；查不到名稱的只列件數；全部商品都買不到時購物車清空，提示照樣列出每一件，空狀態改說「目前都無法購買」。
- 頁首有購物車圖示（[components/MyHeader/CartButton.vue](../components/MyHeader/CartButton.vue)，件數用 `ClientOnly` 顯示），商品頁主按鈕 [components/Shop/AddToCartButton.vue](../components/Shop/AddToCartButton.vue)（可選數量）；商品卡片（`ListingCard`，商店列表與更多商品）右下角有圖示按鈕 [components/Shop/CardCartButton.vue](../components/Shop/CardCartButton.vue)，每按一次加 1 件、標出購物車已有件數，已售完或面交暫停中的商品不顯示；按鈕疊在連結外面（互動元素不能放進連結）。兩者的加入、已滿與提示邏輯共用 [composables/useAddToCart.ts](../composables/useAddToCart.ts)，新增其他加入購物車的入口也用它。
- 頁面：`/shop/cart` 購物車（任何人）、`/shop/checkout` 結帳、`/shop/order/[orderNo]` 訂單明細、`/User/Orders` 我的訂單（限登入，見 [utils/restrictedRoutes.ts](../utils/restrictedRoutes.ts)）、`/User/MyModel/Orders` 站長訂單管理；這些頁面不給搜尋引擎收錄。訂單含個資，一律在瀏覽器端抓（[composables/api/useOrderAPI.ts](../composables/api/useOrderAPI.ts)），不走 SSR。
- 共用計算與檢查在 [utils/order.ts](../utils/order.ts)（前端與 server 共用，有測試）：
  - 金額用 `calculateOrderAmounts`（商品總額扣掉加購少收的金額，見 [add-on.md](add-on.md)；運費沿用 `getShippingFee`，以加購後、優惠折抵前的商品總額計算；優惠折抵另外扣，規則見 [coupon.md](coupon.md)；模幣折抵與訂單完成後的回饋見 [coin.md](coin.md)），能選的取貨方式見「取貨方式的啟用」。
  - 結帳欄位白名單用 `parseCheckoutInput`：超商必填門市店號與名稱，面交必填希望的區域／時段，手機只收台灣手機（`normalizeMobilePhone`），一律要勾同意條款；一筆最多 `MAX_ORDER_ITEMS` 種、單一商品最多 `MAX_ITEM_QUANTITY` 件。
  - 狀態流程與誰能做什麼集中在 `ORDER_ACTION_RULES`，判斷一律用 `resolveOrderAction`／`getAvailableOrderActions`，畫面依它決定顯示哪些按鈕，不要各自寫狀態判斷。
    - 超商：待付款 →（買家回報匯款）待確認入帳 →（站長確認入帳）待出貨 →（填寄件單號）已出貨 →（站長看到到店通知後按標記到店，可略過）已到店 →（買家確認收貨或站長標記）已完成。
    - 已到店（`OrderStatus.已到店`、時間 `Order.arrivedAt`）只給交貨便／店到店：本站收不到超商貨態，由站長手動標記並寄信提醒買家取貨（`OrderMailEvent.已到店`）；賣貨便由賣貨便自己通知，不提供這個動作。`OrderStatus` 的數字存在資料庫，新增狀態一律加在最後。
    - 面交：待付款 → 待確認入帳 → 待面交（可約定面交時間與地點）→（站長按面交完成）已完成。
    - 賣貨便：待付款 →（站長提供賣場連結）仍是待付款 →（站長在賣貨便確認付款後按確認入帳）待出貨 →（寄件編號選填）已出貨 → 已完成。
    - 約定面交時時間與地點（`Order.meetupPlace`，自由文字限 `MEETUP_PLACE_MAX_LENGTH` 字）都必填，訂單頁與通知信附用地點文字搜尋的 Google 地圖連結（`getMapSearchUrl`）；已約定過再修改時改寄「面交時間地點已更新」（`OrderMailEvent.面交已更新`）。地點只出現在買家本人訂單頁、站長訂單管理與寄給買家的信。
    - 取消：買家只能取消待付款；站長可取消待付款、待確認入帳（買家已匯款時要另外退匯）。退款：待出貨、待面交、已出貨、已到店可退款，已完成不能退。
    - 數位套件訂單（`isDigitalOrder`）：待付款 → 待確認入帳 →（站長確認入帳時派發到買家帳號）已完成，不能追加運費、出貨或退款，規則見 [digital-kit.md](digital-kit.md)「販售」。
    - 確認入帳後依「買就送」活動送數位套件，送禮失敗不影響訂單操作，規則見 [digital-kit.md](digital-kit.md)「買就送活動」。
    - 追加運費（只限交貨便／店到店、一筆一次，賣貨便不能追加）：待付款時併入應付總額並重算匯款期限；已匯款後標記 `extraFeePaid = false`，買家回報補匯、站長確認補匯前不能出貨。
  - 付款期限 `SHOP_RULES.paymentDeadlineHours`（`getPaymentDeadline`）：匯款從下單起算，賣貨便從站長提供賣場連結起算（之前 `expiresAt` 為 null）；逾期自動取消只套用匯款訂單（`isOrderExpired`），賣貨便訂單逾期只在後台標示（`isPaymentOverdue`），由站長核對賣貨便後手動取消；待匯款（含待補運費）時才顯示收款帳號（`needsTransfer`，賣貨便訂單一律不顯示，通知信也不附）。
  - 站長訂單管理的「待處理」用 `isOwnerTodoOrder`（含待付款的賣貨便訂單）；其他地方要連到某筆訂單（通知信、優惠券使用紀錄、數位套件送禮紀錄）用 [utils/order.ts](../utils/order.ts) 的 `getAdminOrderPath`。
- 庫存：server 流程在 [server/utils/order.ts](../server/utils/order.ts)，全部在 transaction 內用條件式更新，被搶先修改回 409。
  - 會讀保留數量再寫入的流程（下單、修改商品、修改或拆分已上架的購買紀錄）先用 [server/utils/shopListing.ts](../server/utils/shopListing.ts) 的 `lockListings`（或 `assertReservationKept`）鎖住商品列，避免檢查後才被其他交易加上保留；同一位買家的下單另外用 advisory lock 排隊，平行送出也不會超過待付款筆數上限。批次編輯商品用條件式更新（保留數量與購買紀錄沒變才寫入），被改過的那筆回報失敗。
  - 建立訂單時金額（含加購價與優惠折抵）由 server 依資料庫重新計算，與結帳頁送來的 `expectedTotal` 不同就回 409；每件商品用條件式加上 `reserved`（保留數量），任一件不足整筆失敗。
  - 取消（買家、站長、逾期）釋放 `reserved`；確認入帳時用 `applyListingSale` 把每件記成本站賣出（賣價為下單單價扣掉該列加購少收的 `addOnDiscount` 與分到的優惠折抵 `discountShare`、賣出日期為確認時間），同時扣掉 `reserved`，並在 `OrderItem` 記下拆出的已賣出紀錄、原狀態與商品數量扣掉的件數。
  - 退款還原：整筆賣出的原紀錄改回原狀態；拆出的紀錄在原紀錄狀態沒變、兩筆的追加金額與備註相同（[utils/purchaseInfoMerge.ts](../utils/purchaseInfoMerge.ts) 的 `canMergePurchaseInfos`）時併回原紀錄，否則改回原狀態留在可上架清單，避免併回時刪掉拆出後才改的追加金額或備註；併回時商品數量加回、已售完改回上架中。
  - 逾期未匯款的訂單不靠排程，由 `releaseExpiredOrders` 在讀取訂單時處理；公開商品 API 與賣場管理也會呼叫（`throttle`：同一伺服器實例 1 分鐘最多查一次），有釋放就清公開快取。這是順便做的清理，任何失敗都只記錄錯誤，不讓下單、查看訂單、訂單動作跟著失敗；建立訂單與訂單動作改用 `releaseExpiredOrdersDeferMails`，逾期通知信與該筆的通知信同時寄，只等一次寄信時間。
  - 已上架的購買紀錄被修改或拆分時，用 `assertReservationKept` 擋掉會動到保留件數的修改（低於保留數量或改成不可上架），寫入後 `syncListingQuantity` 把商品數量調降到不超過件數；判斷用 [utils/shopListing.ts](../utils/shopListing.ts) 的 `getReservationConflict`、`getSyncedListingQuantity`。
- 訂單明細 `OrderItem` 是下單當下的快照（標題、單價、圖片路徑與種類），商品之後改價或刪除不影響訂單；顯示用共用元件 [components/Shop/Order/ItemList.vue](../components/Shop/Order/ItemList.vue)、金額 [AmountSummary.vue](../components/Shop/Order/AmountSummary.vue)、收件與取貨 [DeliveryInfo.vue](../components/Shop/Order/DeliveryInfo.vue)（`masked` 遮罩姓名與手機）、狀態標籤 [StatusBadge.vue](../components/Shop/Order/StatusBadge.vue)，買家與站長頁面共用；時間顯示一律用 `formatOrderTime`（台灣時間）。
- 買家訂單頁顯示收款帳號 [PaymentInfoCard.vue](../components/Shop/Order/PaymentInfoCard.vue)，回報匯款／補匯用 [TransferReportModal.vue](../components/Shop/Order/TransferReportModal.vue)（檢查用 `parseTransferReport`）；狀態說明用 `getBuyerOrderHint`。
- 買家訂單頁的進度時間軸用 [Timeline.vue](../components/Shop/Order/Timeline.vue)，步驟與時間由 [utils/orderTimeline.ts](../utils/orderTimeline.ts) 的 `getOrderTimeline` 依取貨方式產生（有測試）；新增訂單時間欄位或流程步驟時一併更新。
- 貨態查詢：交貨便／店到店的寄件單號在 `DeliveryInfo` 附複製按鈕與官方查詢頁連結（[data/shop.ts](../data/shop.ts) 的 `CVS_TRACKING_LINKS`，固定網址，買家自己輸入單號查），出貨通知信也附同一個網址；賣貨便提示到賣貨便查詢。
- 站長訂單管理依「待處理／待付款／已出貨（含已到店）／已完成／取消／退款／全部」分頁（分頁與搜尋關鍵字同步到網址 `tab`、`q`），卡片 [AdminCard.vue](../components/Shop/Order/AdminCard.vue) 個資預設遮罩；所有站長動作共用 [AdminActionModal.vue](../components/Shop/Order/AdminActionModal.vue)（依動作顯示說明與欄位），商品同時掛蝦皮時在確認入帳與退款提醒調整蝦皮庫存。
- 收款帳號存 `ShopPaymentAccount`，可存多組（上限 `PAYMENT_ACCOUNT_LIMIT`），同時最多一組使用中（`isActive`）；在賣場管理「賣場設定 → 收款帳號」管理（清單 [components/Shop/PaymentAccount/ListModal.vue](../components/Shop/PaymentAccount/ListModal.vue)、新增/編輯 [EditModal.vue](../components/Shop/PaymentAccount/EditModal.vue)），整理與檢查用 [utils/shopPaymentInfo.ts](../utils/shopPaymentInfo.ts)；有使用中的帳號（`isPaymentInfoConfigured`）才能用匯款下單，沒有時結帳頁只能選賣貨便。
  - 買家端（結帳狀態、訂單明細、通知信、建立訂單）一律用 [server/utils/paymentAccount.ts](../server/utils/paymentAccount.ts) 的 `findActivePaymentInfo`／`getActivePaymentInfo` 讀使用中那組，只取匯款欄位；待匯款訂單永遠顯示目前使用中的帳號，不鎖定下單當時的帳號。
  - 每組可填站長自己辨識用的名稱（`label`，選填，不給買家看）；清單沒填名稱時顯示「銀行名稱＋末四碼」（`getPaymentAccountTitle`）。
  - 第一組（或目前沒有使用中帳號時新增的那組）自動設為使用中，其餘新增的先備用，要在清單按「設為使用中」切換；使用中的帳號不能刪，要先切換或「停用收款」（全部改為未使用、帳號保留，結帳暫停）。
  - 寫入一律經 [server/utils/paymentAccountAdmin.ts](../server/utils/paymentAccountAdmin.ts) 的 `changePaymentAccounts`（advisory lock 排他鎖排隊，保證同時最多一組使用中，並比對前後的使用中帳號決定是否寄通知）；建立訂單先取同一把的共享鎖（`lockPaymentAccountsShared`）再讀使用中帳號，停用或切換進行中會等它完成。
  - 寫入 API 回傳的 `activeInfoChanged` 是依資料庫實際結果判斷的「買家看到的帳號是否改變」，前端儲存／切換後的提示一律看它，不用開彈窗時的畫面資料推算。
  - 設為使用中時 server 會重新檢查帳號資料（`assertPaymentAccountUsable`，例如銀行已不在清單），不合法回 409；清單上這類帳號不顯示「設為使用中」並提示先編輯。
  - 銀行只能從 [data/banks.ts](../data/banks.ts) 的清單選（財金資訊公司公開的參加機構清單，只收銀行與中華郵政，檔頭註明來源與整理日期，銀行合併或新設時照來源更新）；銀行名稱一律由 server 依代碼帶入（`resolvePaymentInfo`），不採用前端送來的名稱。已存的代碼不在清單時，編輯時要求重新選。
  - 帳號位數跟該銀行常見位數不同時只提醒、不擋儲存（`getAccountLengthHint`，位數存在清單的 `accountLengths`）；沒有官方資料，只列有把握的銀行，沒列的不提醒。
  - 儲存與切換前先預覽買家看到的匯款資訊（沿用 `PaymentInfoCard`），並顯示目前待匯款訂單數；買家看到的帳號改變後提醒站長轉 1 元測試（`PAYMENT_ACCOUNT_TEST_TRANSFER_TOAST`）。
  - 使用中帳號的匯款欄位（代碼、帳號、戶名，`isSamePaymentInfo`）因新增、編輯或切換而改變時，寄 `buildPaymentInfoChangedMail` 給站長（帳號只寫末四碼），並寄 `OrderMailEvent.收款帳號更新` 給待匯款訂單（`pendingTransferOrderWhere`）的買家；停用收款時不通知買家，只改名稱或改備用帳號不寄信。
  - 切換後已匯到舊帳號、還沒回報的買家，站長確認入帳時要兩個帳戶都查，切換確認視窗會提醒。
- API（訂單相關回應一律 `Cache-Control: no-store`）：
  - 登入者：`GET /api/shop/checkout-data`（結帳頁一次載入：公開商品、結帳狀態、運費級距表、進行中的加購活動、全站休假設定，[server/utils/checkout.ts](../server/utils/checkout.ts) 的 `getCheckoutData`）、`GET /api/shop/checkout-status`（只回收款帳號是否設定的布林值、本人尚未確認付款的訂單筆數與商品件數，數位套件結帳視窗用）、`POST /api/shop/orders`（建立訂單）、`GET /api/shop/orders`（本人訂單）、`GET /api/shop/orders/[orderNo]`（本人訂單明細，待匯款時附收款帳號）、`POST /api/shop/orders/[orderNo]/action`（買家動作）。userId 與通知信 Email 一律取自登入 token，查詢都加上 `userId` 條件，別人的訂單回 404。
  - 站長：`GET /api/shop/admin/orders`、`POST /api/shop/admin/orders/[orderNo]/action`、收款帳號 `/api/shop/payment-accounts`（`GET` 清單、`POST` 新增、`PUT`/`DELETE /[id]`、`POST /[id]/activate` 切換、`POST /deactivate` 停用收款，都回傳清單＋待匯款訂單數），第一行呼叫 `requireOwner`。
  - 訂單編號 `formatOrderNo`（日期＋8 碼隨機碼，server 用 `crypto` 產生），路由參數用 `isValidOrderNo` 驗證。
  - 濫用防護：建立訂單與訂單動作有頻率限制（[server/utils/memberRateLimit.ts](../server/utils/memberRateLimit.ts)），每人尚未確認付款（待付款＋待確認入帳，`HOLDING_ORDER_STATUSES`）的訂單同時最多 `MAX_PENDING_ORDERS` 筆、商品合計最多 `MAX_HELD_ITEM_QUANTITY` 件（`getUserHoldStatus` 計算，查詢本身是 `userHoldStatusQueries`，可跟其他讀取併進同一個 `$transaction`）；購物車單筆超過件數上限就說明原因並停用結帳按鈕，結帳頁再加上已有的訂單件數檢查，server 下單時以最新資料再檢查一次；被擋時的訊息（`getPendingLimitMessage`、`getHeldQuantityLimitMessage`）一律說明「避免商品被下單後未付款而佔住」與解除方式。
- 通知信：Gmail SMTP（環境變數 `GMAIL_USER`、`GMAIL_APP_PASSWORD`，放 server 端 runtimeConfig；沒設定就不寄，訂單照常運作），寄送在 [server/utils/orderMail.ts](../server/utils/orderMail.ts)，內容在 [utils/orderMail.ts](../utils/orderMail.ts) 的 `buildOrderMail`（純文字、主旨去掉換行）。哪個動作寄給誰見 `ACTION_MAILS`；買家的信只寄到下單帳號的 Email，站長的信寄到 `OWNER_EMAIL`；寄件人名稱與主旨開頭（【簡稱】、【簡稱站長】）用網站設定的簡稱（[server/utils/siteSetting.ts](../server/utils/siteSetting.ts) 的 `getMailBrand`，讀不到用預設）；站長的訂單信內文列出買家 Email 並設 Reply-To 為買家，直接回覆就能聯絡買家，買家的信不設 Reply-To、維持「請勿直接回覆」，不讓站長 Email 外流；寄信失敗只記錄錯誤，不影響訂單操作；SMTP 連線設短逾時，整批寄信最多等幾秒就先回應 API，避免 serverless 函式逾時讓買家以為下單失敗而重送。
- 建表 SQL 在 [prisma/sql/shop-orders.sql](../prisma/sql/shop-orders.sql)（含開啟 RLS），部署前先在 Supabase 執行。

## 7-11 賣貨便
- 賣貨便沒有公開 API，採人工流程：買家結帳選「7-11 賣貨便」（不填門市，門市在賣貨便選）→ 站長收到「新訂單（賣貨便）」通知，在賣貨便開賣場（金額＝訂單應付總額，付款方式只開線上付款）→ 訂單管理按「提供賣場連結」貼上連結（寄信給買家、付款期限從此起算）→ 在賣貨便看到付款後按「確認付款」→ 出貨（寄件編號選填）。
- 下單後站長要在 `SHOP_RULES.myshipLinkHours` 小時內（`getMyshipLinkDeadline`，存在 `expiresAt`）提供賣場連結，逾時由 `cancelExpiredOrders` 自動取消並通知買家與站長（此時買家一定還沒付款），避免商品被無限期保留。
- 每位買家同時最多 `MAX_PENDING_MYSHIP_ORDERS` 筆待付款的賣貨便訂單（另外仍算進 `MAX_PENDING_ORDERS` 總上限，提供賣場連結後不會逾期取消，所以另外限制）；結帳頁從結帳狀態（`checkout-data` 的 `status`）取得目前筆數，滿了就提示並擋下送出，server 下單時再檢查一次。
- 站長的「確認入帳」對賣貨便訂單顯示為「確認付款」，按鈕、彈窗標題與提示一律用 `getOwnerActionLabel`；提供賣場連結的彈窗有「複製開賣場資料」（`buildMyshipListingText`：訂單編號、商品、金額），開賣場時直接貼上。
- 取貨方式的顯示名稱一律用 `getShippingMethodLabel`（結帳選項、訂單頁、通知信共用），不要各自寫對照表；結帳選項另外標出這筆訂單的運費與付款方式。
- 買家不用回報匯款（`回報匯款` 對賣貨便訂單不開放）；待付款時訂單頁用 [components/Shop/Order/MyshipPayCard.vue](../components/Shop/Order/MyshipPayCard.vue) 顯示賣場連結（可一鍵複製）、金額、期限與只接受線上付款的提醒，還沒提供連結時顯示開賣場期限。
- 賣場連結存 `Order.myshipUrl`（欄位 SQL [prisma/sql/order-myship.sql](../prisma/sql/order-myship.sql)），一律經 [utils/order.ts](../utils/order.ts) 的 `parseMyshipUrl` 檢查：只接受 `https://` 且主機完全等於 `MYSHIP_HOST`（不可帶帳密、埠號），避免貼錯或站長帳號被盜時把釣魚連結寄給買家；顯示連結一律 `target="_blank" rel="noopener noreferrer"`，買家頁面與信件提醒連結一定是這個網域開頭。
- 可重新提供連結（例如貼錯），每次提供都寄信並重新計算付款期限。
- 本站看不到買家有沒有在賣貨便付款，所以提供賣場連結後：買家不能自己取消（要聯絡賣家）、付款期限過了也不自動取消（買家可能剛付款，後台標示已逾期由站長核對後手動取消，取消彈窗會提醒先確認買家沒有付款），避免已付款的訂單被取消、商品被別人買走。
- 可用優惠券（開賣場時照折抵後的應付總額），不能追加運費；超商理賠、取貨期限等下單須知照常適用（`isStorePickupShipping`）。
- 賣貨便的付款方式（只開線上付款、不開取貨付款）要站長在賣貨便開賣場時設定，本站只能提醒，無法強制。

## 休假模式
- 兩層設定存在 `ShopVacation`（建表 SQL：[prisma/sql/shop-vacation.sql](../prisma/sql/shop-vacation.sql)）：全站商店（`scope` 為 `site`，站長統一關閉）與賣家帳號的商店（`scope` 為帳號 userId）；商品屬於哪個賣家看模型的建立者 `MyModel.userId`，同一賣家的商品不論購買紀錄狀態一起休假，沒有建立者的模型只受全站休假影響。
- 每組設定：開關、說明文字（留空用預設）、開始日／結束日（選填，結束日休到當天結束、隔天自動恢復營業）、預計恢復營業日（選填，只顯示不自動恢復，有結束日時不存）。判斷、顯示文字、欄位檢查與表單換算都在 [utils/shopVacation.ts](../utils/shopVacation.ts)（有測試），是否休假中一律用 `getVacationStatus`／`getActiveVacation`，全站休假優先於賣家休假。
- 休假中只擋新下單：商品照常顯示、可收藏、可在商品頁加入購物車與聯絡賣家；已成立的訂單照常處理，逾期取消也照常。
- 前台：休假狀態一律用 [composables/useShopVacation.ts](../composables/useShopVacation.ts)（全站設定共用 `useSiteVacation` 的 SSR 資料，賣家設定讀公開商品的 `sellerVacation`），說明區塊用 [components/Shop/VacationNotice.vue](../components/Shop/VacationNotice.vue)。商店列表與首頁商品區在全站休假、或列表商品全都是休假中賣家時顯示橫幅（`getListVacation`，不同賣家的設定不一樣時改用預設文字、不帶日期）；商品卡片標示「商店休假中／賣家休假中」並隱藏卡片上的加入購物車按鈕；商品頁在購買區上方說明；購物車在上方說明全站休假、在各商品標出賣家休假並停用結帳（`getVacationBlockMessage`，進購物車時重抓全站設定）；結帳頁每次重抓全站設定，休假中改顯示無法結帳。
- server 下單（`createOrder`）在交易裡以最新設定再檢查一次，休假中回 409。
- 後台：「賣場設定 → 休假模式」（[components/Shop/VacationModal.vue](../components/Shop/VacationModal.vue)，每組欄位 [VacationFields.vue](../components/Shop/VacationFields.vue)，即時顯示狀態與前台文字），只送出有修改的那一組；彈窗上方列出待付款／待確認入帳與待出貨／待面交的訂單筆數，方便休假前處理。後台狀態共用 [composables/useAdminVacation.ts](../composables/useAdminVacation.ts)：賣場設定選單標出休假中或已排定的商店，賣場管理與訂單管理頁上方用 [components/Shop/VacationAdminAlert.vue](../components/Shop/VacationAdminAlert.vue)（休假設定彈窗也放在這裡，選單改 `showModal` 打開）顯示狀態（`getVacationAdminNotes`），自動恢復前 `VACATION_REMIND_DAYS` 天內或已過預計恢復營業日仍在休假時另外提醒（`getVacationReminder`），只在後台顯示、不寄信。儲存後清掉這次瀏覽已抓過的前台商品與休假資料。
- API：`GET /api/shop/vacation` 公開、走公開快取，只回開啟中的全站設定；公開商品列表與明細帶 `sellerVacation`（只帶開啟中的設定，模型的 `userId` 用 `publicListingInclude` 取來對應後由 `withSellerVacation` 拿掉，不對外）；`GET`／`PUT /api/shop/admin/vacation` 限站長，`target` 為 `site` 或 `mine`，`mine` 的帳號一律取自 token；讀取時一併回傳待處理訂單筆數。排定的期間由前端與下單時依日期判斷，日期到了不需要清快取。

## 取貨方式的啟用
- 站長在「賣場設定 → 取貨與運費」勾選啟用的取貨方式（至少留一種），關閉的方式存在運費表的 `disabledMethods`（跟運費級距同一筆、同一支 API），關閉後運費設定照樣保留；沒存過這個欄位時視為全部啟用，檢查用 `parseShippingFeeTable`。
- 啟用的方式一律用 [utils/shippingFee.ts](../utils/shippingFee.ts) 的 `getEnabledShippingMethods` 取得；前台顯示（商品頁、購物車、運費表）用 [composables/useEnabledShippingMethods.ts](../composables/useEnabledShippingMethods.ts)，運費表載入失敗時當作全部啟用。
- 一筆訂單能選的方式用 [utils/order.ts](../utils/order.ts) 的 `getAllowedShippingMethods`（從啟用的方式挑；有僅限面交的商品只能選面交，面交關閉時回空陣列）；server 下單用 `getShippingMethodError` 以最新設定再檢查一次，不能選就回 409。
- 面交關閉時僅限面交的商品暫時不能購買：商品卡片標示「面交暫停中」、商品頁停用購買按鈕並隱藏聯絡賣家、購物車標示並停用結帳、結帳頁改顯示無法結帳（`MEETUP_PAUSED_MESSAGE`）。後台修改彈窗取消勾選面交時，顯示目前在架上（前台買得到）的僅限面交商品數，讓站長判斷影響範圍。
- 商品頁的取貨方式、運費表、購物車的運費與付款說明只列啟用的方式；條款頁的運費表傳 `show-all` 列出全部。已成立的訂單不受關閉影響，照原本的流程走完。

## 運費
- 運費表（交貨便／店到店級距、賣貨便每筆固定運費）由站長在賣場管理「賣場設定 → 取貨與運費」維護（直接開編輯彈窗 [components/Shop/ShippingFee/EditModal.vue](../components/Shop/ShippingFee/EditModal.vue)，跟前台共用 `useShippingFeeTable` 的同一份資料），存在 `ShippingFeeSetting`（全站一筆，建表 SQL [prisma/sql/shipping-fees.sql](../prisma/sql/shipping-fees.sql)）；還沒存過時用 [data/shop.ts](../data/shop.ts) 的 `DEFAULT_SHIPPING_FEE_TABLE`，讀資料庫用 `parseStoredShippingFeeTable`（缺少的運費欄位補預設值，不讓已存的級距整份失效；之後新增運費欄位時同樣在這裡補預設）。
- 交貨便／店到店每家 1～`SHIPPING_FEE_LIMITS.maxTiers` 個級距、最後一級以上不限，兩家級距可以不同，賣貨便為單一整數運費；檢查一律用 [utils/shippingFee.ts](../utils/shippingFee.ts) 的 `parseShippingFeeTable`（前端表單、owner API、讀資料庫共用）。
- 計算用 `getShippingFee`（面交免運、賣貨便固定、超商依商品總額級距整筆收一次），級距表一律當參數傳入，不要在共用函式裡讀預設表；表格顯示用 `getShippingFeeRows`（指定超商的級距上限合併切區間，只傳啟用中的超商），購物車的「起」用 `getMinCvsShippingFee`（只算啟用中的超商）。
- API：`GET /api/shop/shipping-fees` 公開、走公開快取；`PUT` 限 owner，成功後公開快取自動清除。讀取在 [server/utils/shippingFee.ts](../server/utils/shippingFee.ts)：下單與優惠試算用 `loadShippingFeeTable`／`findShippingFeeSetting` 直接讀資料庫，前台顯示用 `getPublicShippingFeeTable`。
- 前台：運費表元件與購物車用 `useShopAPI` 的 `useShippingFeeTable`（SSR、同 key 共用，失敗不跳通知、顯示載入失敗）；結帳頁每次載入由 `checkout-data` 一起重抓，載入失敗不顯示表單。改價後已成立的訂單不變，結帳中的買家送出時金額不同會被 409 擋下重新確認。
