# 自營購物：上架與商品頁

- 尚未實作的部分（購物車、結帳、訂單、通知信）規劃見 [plans/shop.md](plans/shop.md)。

## 商品（`Listing`）與庫存來源
- 一個商品綁定一筆購買紀錄（`purchaseInfoId` 唯一），庫存以該購買紀錄為準。
- 購買紀錄或模型底下有商品（不論商品狀態）時，刪除 API 回 409 要求先到上架管理刪除商品，讓刪除一律走商品的保留數量檢查與 R2 清檔；不要依賴資料庫的 cascade 連帶刪除商品。前端刪除流程要等 API 成功才清 R2 圖片。
- 狀態為未組裝、已組裝、完成品的購買紀錄能上架（未入庫、已賣出不行），清單是 [utils/shopListing.ts](../utils/shopListing.ts) 的 `LISTABLE_STATUSES`，判斷一律呼叫 `canListPurchaseInfo`，不要用 `isInStatus`（它的未組裝分類包含未入庫）。
- 剩餘可買數量一律呼叫 `getListingAvailable`：以購買紀錄目前件數為上限、扣掉 `reserved`，購買紀錄變成不可上架的狀態時為 0；是否可購買用 `isListingPurchasable`。
- 上架/編輯的欄位檢查（售價正整數、數量不低於 `reserved`；狀態為上架中時數量不超過購買紀錄件數且購買紀錄狀態必須可上架）寫在 `validateListingInput`，前端表單與 server API 共用；非上架中不檢查件數上限，購買紀錄拆分後仍能下架。
- 上架彈窗編輯既有商品時保留原狀態（已售完的商品選單多一個已售完），不要把狀態預設回上架中。
- 商品標題用 `getListingTitle`（自訂標題 → `getModelDisplayName`）。
- 商品狀況文字（`ListingConditionText`）依購買紀錄狀態各設一段（富文本、不開放插圖），同狀態的商品共用；在上架管理的「上架基礎設置 → 商品狀況文字」設定（[components/Shop/ConditionTextModal.vue](../components/Shop/ConditionTextModal.vue)），存檔內容空白即刪除該狀態設定。沒設定的狀態在商品頁不顯示「商品狀況」。公開明細 API 依購買紀錄**目前**狀態帶出 `conditionText`；後台共用 [composables/useListingConditionTexts.ts](../composables/useListingConditionTexts.ts)，API 在 `/api/shop/conditions`，限 owner。
- 上架/編輯彈窗的售價欄下方顯示該購買紀錄的單件購買價格（四捨五入），購買單價一律用 [composables/usePurchaseUnitPrice.ts](../composables/usePurchaseUnitPrice.ts) 的 `getPurchaseUnitPriceTWD`（從 store 的 `myModelList` 依購買紀錄 id 取、換算台幣），不要為此讓商品 API 帶出進價。
- 批次上架：上架管理「可上架」每筆可勾選（跨子分頁累積，「全選此分頁」只選目前子分頁篩選後的項目），按「批次上架」開 [components/Shop/BatchListingModal.vue](../components/Shop/BatchListingModal.vue)。
  - 描述與狀態（上架中／已下架）整批共用；描述不開放插圖，避免刪除其中一個商品時清掉其他商品共用的描述圖。
  - 售價、數量（預設帶滿件數）、僅限面交、同時掛蝦皮逐筆設定；上方的僅限面交／同時掛蝦皮勾選會套用到全部。
  - 售價可用規則一鍵帶入：購買單價 × 倍率或 + 固定金額、四捨五入，計算用 `applyPriceRule`；沒有購買價格的那筆手填。
  - 不帶標題與實拍照（標題顯示展示名稱、商品圖照 `getListingImages` 規則退回），要補請上架後逐筆編輯。
  - 能建的先建：前端與 server 都逐筆用 `validateListingInput` 檢查（單筆轉換用 `toBatchListingForm`），合法的建立、不合法的留在彈窗顯示原因。一次最多 `MAX_BATCH_LISTINGS` 筆。
- 上架管理的上架相關設定（常用上架訊息、商品狀況文字、聯絡資訊）收在標題列右側的「上架基礎設置」齒輪選單（已上架與可上架都會用到），新增設定時加進選單的 `baseSettingItems`，不另外散放在頁面上。
- 我的模型詳細頁的每張購買資訊卡片也能上架（[components/ModelDetial/PurchaseInfo/index.vue](../components/ModelDetial/PurchaseInfo/index.vue)），只對 owner 顯示：已有商品時不論商品狀態都顯示商品狀態標籤＋「編輯商品」，沒有商品時只有可上架的狀態才顯示「上架」；共用同一個上架彈窗 [components/Shop/ListingFormModal.vue](../components/Shop/ListingFormModal.vue)。
- 商品狀態標籤顏色一律用 `getListingStatusBadgeColor`。

## API 與權限
- 公開：`GET /api/shop/listings`（只回上架中且有剩餘數量，可帶 `modelId`）、`GET /api/shop/listings/[id]`（已下架回 404）。回傳前一律經 `toPublicListing` 拿掉 owner 內部欄位（`purchaseInfoId`、`alsoOnShopee`），前台元件的型別用 `PublicListing`；新增公開商品 API 時比照處理。
- owner：`GET /api/shop/admin/listings`（可帶 `modelId` 只取該模型的商品）、`POST`/`PUT`/`DELETE /api/shop/listings`、`POST /api/shop/listings/batch`（批次上架，回傳 `created` 與 `failed`），第一行呼叫 `requireOwner`；有 `reserved` 時不能刪除。
- 回傳的關聯資料統一用 [server/utils/shopListing.ts](../server/utils/shopListing.ts) 的 `listingInclude`，購買紀錄只帶 `id`/`status`/`amount`，不外流進價；表單解析與描述 HTML 清洗用 `parseListingBody`，批次上架用 `parseBatchListingBody`（欄位白名單、描述只清洗一次、狀態限上架中／已下架、筆數上限、購買紀錄不可重複）。
- 前端呼叫集中在 [composables/api/useShopAPI.ts](../composables/api/useShopAPI.ts)：首頁區塊、商品列表、明細走 `useFetchApi`（SSR），其餘用 `fetchApiBase`。

## 頁面與元件
- `/shop` 列表、`/shop/[listingId]` 明細、首頁 [components/Home/ShopSection.vue](../components/Home/ShopSection.vue)、`/User/MyModel/Shop` 上架管理、`/terms`、`/privacy`；NavBar 有「商店」與 owner 的「上架管理」。
- 商品描述常用訊息範本（`ListingTemplate`）：上架管理頁「上架基礎設置」裡的「常用上架訊息」按鈕開啟列表彈窗 [components/Shop/TemplateListModal.vue](../components/Shop/TemplateListModal.vue) 新增/編輯/刪除，上架彈窗可新增/編輯並點選插入描述游標位置（沒點過編輯區時加在最後）；插入列是共用元件 [components/Shop/TemplateInsertBar.vue](../components/Shop/TemplateInsertBar.vue)（單筆與批次上架彈窗共用）；清單共用 [composables/useListingTemplates.ts](../composables/useListingTemplates.ts) 的同一份清單，編輯彈窗為 [components/Shop/TemplateEditorModal.vue](../components/Shop/TemplateEditorModal.vue)。插入的是內容複本，改/刪範本不影響已上架商品；範本不開放插圖，避免刪商品時清掉範本共用的圖片。API 在 `/api/shop/templates`，限 owner。
- 上架管理用外層分頁切換「已上架／可上架」（預設已上架），兩個分頁內再各自依狀態分子分頁；外層與子分頁的數量都是篩選後筆數。
- 已上架的商品依狀態分「上架中／已下架／已售完」子分頁（預設上架中，分頁內依建立時間新到舊）；商品不論狀態都佔用其購買紀錄，刪除商品後該購買紀錄才回到「可上架」。
- 可上架的購買紀錄依購買紀錄狀態分「已組裝／未組裝／完成品」子分頁（預設已組裝）；資料來自 store 的 `myModelList`，不另打 API。
- 已上架與可上架共用同一個 `ModelFilterPanel` + `useModelFilter`，選項列兩邊模型的聯集（切換分頁時選項與已選條件不變）；品牌/類型/比例/題材比對模型，關鍵字比對模型欄位，商品另外比對商品標題。
- 上架管理的篩選與分頁都放進網址：篩選參數不加前綴，外層分頁用 `tab`、子分頁用 `listing-tab`、`listable-tab`（值為分頁名稱，預設分頁不寫進網址）。
- 模型有上架中商品時，展示頁顯示「此模型販售中」按鈕、模型卡片（[components/MyModel/GalleryCard.vue](../components/MyModel/GalleryCard.vue)，首頁、探索更多、搜尋、我的收藏共用）底部顯示「販售中 NT$xxx」按鈕，多件時都連到最低價那件；判斷一律用 [composables/useSaleListings.ts](../composables/useSaleListings.ts) 的 `getSaleListing`（沿用 `useListings` 的公開列表，各處共用同一份資料），不要各自打 API 查。
- 商品頁標題旁的收藏按鈕就是收藏對應的模型（沿用 `FavoriteButton`，模型取自 store 的 `allModelList`），與展示頁共用收藏數，也是「大家都想買」的排序依據；商品沒有獨立的收藏。
- 首頁「出清中」區塊 [components/Home/ShopSection.vue](../components/Home/ShopSection.vue) 由 [components/MyHeader/index.vue](../components/MyHeader/index.vue) 在首頁渲染：手機放在輪播圖上方，md 以上絕對定位疊在輪播圖上緣（不放在 `pages/index.vue`），用 `GlowBorder` 外框包住無限跑馬燈，列出全部上架中商品（最新上架在前，數量少時重複補滿一輪），滑鼠移入/按住/鍵盤聚焦時暫停；卡片用橫向小卡 [components/Shop/ListingMiniCard.vue](../components/Shop/ListingMiniCard.vue)。
- 首頁「熱門排行」有「大家都想買」頁籤列出上架商品，規則見 [favorites.md](favorites.md)。
- 需要在卡片上標示「這款模型正在出清、可點去商品頁」時用 [components/SaleRibbon.vue](../components/SaleRibbon.vue)（`corner` 斜掛卡片右下角，外層要 `relative` + `overflow-hidden`；`chip` 用於窄空間的列），不要另外做標籤樣式。
- 商品頁底部「更多商品」依同類別、同品牌、同比例、同題材分區列出其他上架商品（[utils/relatedListings.ts](../utils/relatedListings.ts) 的 `pickRelatedListings`，各隨機取 8 筆、排除目前商品，讓每個商品都有曝光機會），四區都沒有時改列「其他商品」（`pickOtherListings`）；資料用 `useRelatedListings`（lazy，不擋換頁），5 分鐘內抓過公開列表（列表頁、首頁、上一個商品頁）就沿用，超過才重抓，判斷用 [utils/freshCache.ts](../utils/freshCache.ts) 的 `pickFreshCache`。
- 商品頁明細（`useListing`）是 lazy、不 await：換頁時立刻切到商品頁並顯示骨架畫面 [components/Shop/ListingDetailSkeleton.vue](../components/Shop/ListingDetailSkeleton.vue)，商品頁版面有變動時骨架跟著調；錯誤不跳通知，由頁面顯示（404 顯示已下架、其他錯誤可重新載入）。
- SSR 頁面需要隨機時，用 `useState` 產生隨機種子（伺服器產生、隨頁面傳到瀏覽器）再用 `seededPick` 洗牌，不要直接 `Math.random()` 排序，避免伺服器與瀏覽器結果不一致。
- 商品要顯示收藏或依收藏數處理時，用 `getListingFavoriteModel` 取 store 中帶收藏的模型，不要各自重寫查找邏輯。
- 展示頁的販售中按鈕用 [components/Shop/SaleButton.vue](../components/Shop/SaleButton.vue)。
- 商品卡片 [components/Shop/ListingCard.vue](../components/Shop/ListingCard.vue) 用於 `/shop` 列表；列表篩選沿用 `useModelFilter`（先篩模型再保留對應商品，選項只列上架商品實際有的值），排序用 `sortListings`；完全沒有商品時隱藏篩選區，只顯示「目前沒有商品」。商店頁（`/shop` 開頭）不顯示頁首的「藝廊搜尋」，商品搜尋只用篩選區的關鍵字，見 [components/MyHeader/index.vue](../components/MyHeader/index.vue)。
- 實拍照上傳到 `StorageBucket.model_finish_info_images`（檔名前綴 `shop_listing_img`），顯示用 `getModelFinishImagePublicUrl`。刪除商品或移除照片時一併清 R2（含描述內嵌圖）。
- 商品圖片一律用 [utils/shopListing.ts](../utils/shopListing.ts) 的 `getListingImages`：實拍照 → 購買紀錄對應的完成資訊照片；都沒有時代表圖退回模型主圖 → 佔位圖（`ModelCoverImage` 傳 `finish-fallback="false"`），不准用模型的其他完成作品（`finish_infos[0]`），避免未組裝或別台的完成照被當成這件商品。商品 API 的 `purchaseInfo.finishInfo` 帶出對應完成資訊的 id 與照片。
- 完成資訊與購買紀錄一對一對應（`ModelFinishInfo.purchaseInfoId`，可不填、購買紀錄刪除時自動清空），在完成資訊新增/修改表單的「對應購買紀錄」下拉設定（[components/ModelDetial/FinishInfo/PurchaseInfoSelect.vue](../components/ModelDetial/FinishInfo/PurchaseInfoSelect.vue)，可選清單用 [utils/finishInfo.ts](../utils/finishInfo.ts) 的 `getLinkablePurchaseInfos`）；server 用 `assertPurchaseInfoLinkable` 檢查同模型且未被其他完成資訊對應。拆分購買紀錄時對應留在原紀錄。
- 我的模型詳細頁的購買資訊卡片顯示對應的完成資訊（`getLinkedFinishInfo`、`getFinishInfoLabel`）；商品頁有對應完成照時「看這件商品的完成作品」連到展示頁的 `#finish-完成資訊id` 錨點，否則連到整個模型的完成作品。
- 商品描述插圖的清檔沿用 `useDescriptionImageCleanup`（規則見 [finish-info-description.md](finish-info-description.md)），刪除商品時也只刪編輯器上傳的描述圖。
- 商品沒上傳實拍照時，顯示的是模型既有的完成照/主圖（直接引用 DB 路徑），不會另外複製上傳；這些共用圖片在任何商品流程都不能刪。
- 僅限面交（`meetupOnly`）的商品頁不顯示超商運費表，改顯示一句面交取貨說明；下單須知傳 `meetup-only` 隱藏超商寄送專用的條目（運費與分箱、超商理賠、超商取貨期限、門市資訊、運送損壞）。新增超商專用的下單須知條目時同樣加上這個判斷；條款頁維持完整內容。
- 下單須知 [components/Shop/OrderNotice.vue](../components/Shop/OrderNotice.vue) 與運費表 [components/Shop/ShippingFeeTable.vue](../components/Shop/ShippingFeeTable.vue) 是明細頁、條款頁（之後的結帳頁）共用的唯一來源，文案裡的數字從 `SHOP_RULES` 帶入。

## 轉帳匯款（購物車開放前）
- 匯款帳號不存進系統、不顯示在網站上，一律由賣家在買家聯絡後私下提供；網站只存賣家聯絡資訊。
- 聯絡資訊存 `ShopContactInfo`（LINE ID、Email、電話；全站一筆、id 固定 1），在上架管理「上架基礎設置 → 聯絡資訊」編輯（[components/Shop/ContactInfoModal.vue](../components/Shop/ContactInfoModal.vue)）。
- 欄位整理與檢查用 [utils/shopContactInfo.ts](../utils/shopContactInfo.ts)：`normalizeContactInfo` 整理輸入、`validateContactInfo` 前後端共用（全部留空即清除設定）、是否有設定一律用 `isContactInfoConfigured`（至少一種聯絡方式）。
- API：`GET /api/shop/contact-info` 需登入（未登入 401），`PUT` 限 owner；聯絡資訊不放進公開 API 或 SSR 內容，公開明細 API 只帶 `hasContactInfo` 布林。
- 購物車開放前商品頁不顯示購物車按鈕，購買主按鈕用 [components/Shop/ContactBuyButton.vue](../components/Shop/ContactBuyButton.vue)（「聯絡購買」），商品有剩餘數量且 `hasContactInfo` 為 true 才顯示；已售完改顯示 disabled 的「已售完」按鈕。點按鈕開彈窗時才抓資料。
- 聯絡賣家彈窗共用 [components/Shop/ContactSellerModal.vue](../components/Shop/ContactSellerModal.vue)（標題與說明文字依情境傳入，含登入檢查、聯絡方式複製、防詐聲明），商品頁聯絡購買與展示頁「聯絡賣家詢問」都用它，不要各自重寫。未登入時說明為什麼要登入（防冒充賣家詐騙）並附可展開的防詐聲明，「前往登入」用 `getLoginRoute` 帶上目前頁面，登入後跳回。
- 交易安全與防詐聲明 [components/Shop/AntiFraudNotice.vue](../components/Shop/AntiFraudNotice.vue) 是聯絡賣家彈窗、商品明細頁、條款頁共用的唯一來源，調整文案只改這裡。

## 運費
- 費率表放 [data/shop.ts](../data/shop.ts) 的 `SHIPPING_FEE_TABLE`，計算用 [utils/shippingFee.ts](../utils/shippingFee.ts) 的 `getShippingFee`（面交免運、超商依商品總額級距整筆收一次），表格顯示用 `getShippingFeeRows`；超商調價只改設定檔。
