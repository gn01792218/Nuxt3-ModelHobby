# 需求規劃：自營購物（模型出清直購）

- 狀態：規劃中，尚未實作。實作完成後，把確定的規則改寫成 `docs/` 底下的規則文件，並刪除本檔中已不適用的段落。
- 目標：把自己的模型庫存放到本站直接賣給買家，不透過蝦皮，省下平台抽成。

## 1. 範圍

### MVP（第一階段必做）
- 購物頁面：公開的商品列表＋商品明細頁，訪客可瀏覽。
- 上架管理：owner 從「我的模型」選擇某筆購買紀錄上架，設定售價、數量、商品狀況說明。
- 結帳：買家填收件資訊 → 選付款/物流方式 → 導向金流付款。
- 金流串接：付款結果由金流商用伺服器通知回傳，後端驗證後才把訂單改成「已付款」。
- 訂單管理：owner 後台看訂單、填出貨單號、取消訂單；買家看自己的訂單狀態。
- 售出後自動回寫庫存：付款成功時把對應件數拆成「已賣出」狀態，毛利統計自動生效（見第 3 節）。

### 第二階段（之後再做）
- 物流 API 串接（自動產生超商寄件代碼、查詢貨態）。
- 線上退款（信用卡刷退 API）。
- 優惠碼、組合價、多件折運費。
- 商品問答/留言、買家評價展示。
- 交易通知 Email 模板美化、LINE 官方帳號通知。

### 不做
- 多賣家平台（只有 owner 一位賣家）。
- 購物車跨裝置同步以外的複雜行銷功能（會員等級、點數）。

## 2. 頁面規劃

| 頁面 | 路徑（暫定） | 對象 | 內容 |
|---|---|---|---|
| 商品列表 | `/shop` | 所有人 | 上架中商品卡片、篩選（沿用品牌/類型/比例/題材篩選）、排序（新上架/價格） |
| 商品明細 | `/shop/[listingId]` | 所有人 | 圖片輪播、售價、剩餘數量、商品狀況、盒況、運費說明、加入購物車；可連到既有展示頁 |
| 購物車 | `/shop/cart` | 所有人 | 調整數量、運費試算、前往結帳 |
| 結帳 | `/shop/checkout` | 登入者（或訪客，待確認） | 收件人、電話、Email、物流方式（超商/宅配）、付款方式、同意條款 |
| 付款結果 | `/shop/order/[orderNo]` | 下單者 | 訂單狀態、付款資訊（ATM 帳號/超商代碼）、出貨單號 |
| 我的訂單 | `/User/Orders` | 登入者 | 歷史訂單列表 |
| 上架管理 | `/User/MyModel/Shop` | owner | 上架/下架/改價/改數量 |
| 訂單管理 | `/User/MyModel/Orders` | owner | 依狀態分頁、填出貨單號、取消、備註 |
| 條款頁 | `/terms`、`/privacy`、`/return-policy` | 所有人 | 服務條款、隱私權政策、退換貨政策（金流商審核通常要求有） |

- 商品卡片/明細的圖片與名稱沿用全站規則：`getModelFinishImagePublicUrl`/`getModelMainImagePublicUrl`、`getModelDisplayName`（見 [CLAUDE.md](../../CLAUDE.md) 慣例）。
- 篩選沿用 [model-filter.md](../model-filter.md) 的 `useModelFilter`，不另寫一套。
- 商品卡片與 [components/MyModel/GalleryCard.vue](../../components/MyModel/GalleryCard.vue) 結構雷同時抽共用元件。

## 3. 資料模型（Prisma 草案）

### 核心設計：上架單位綁定 `PurchaseInfo`
- 庫存的唯一來源是既有的 `PurchaseInfo`（狀態記在每筆購買紀錄上，見 [model-status.md](../model-status.md)），上架時選一筆非「已賣出」的購買紀錄，可賣數量上限為該紀錄的 `amount`。
- 付款成功時，沿用拆分購買紀錄的邏輯（[server/api/myModels/PurchaseInfo/split/[Id].post.ts](../../server/api/myModels/PurchaseInfo/split/[Id].post.ts)、`isValidSplit`）把售出件數拆成新的「已賣出」紀錄，並寫入 `sellingPrice`（成交單價）、`sellingCurrency = "tw"`、`sellingDate`（付款時間），統計區與毛利（[profit-and-currency.md](../profit-and-currency.md)）直接生效。
- 拆分邏輯需先抽成 server util，讓 API 與付款通知共用，不要複製一份。
- 整筆購買紀錄全部售出時（拆分規則要求原紀錄至少留 1 件），改為直接把原紀錄狀態改成已賣出，這個分支要補進共用 util 與測試。

### 新增資料表
```prisma
model Listing {            // 上架商品
  id             Int      @id @default(autoincrement())
  purchaseInfoId Int      // 綁定的購買紀錄（庫存來源）
  modelId        Int      // 方便查詢與顯示
  title          String?  // 自訂商品標題，空值用 getModelDisplayName
  price          Int      // 售價（台幣，整數元）
  quantity       Int      // 上架數量（<= purchaseInfo.amount）
  reserved       Int      @default(0) // 結帳中保留的數量
  condition      String   // 商品狀況：全新未拆/已拆未組/缺件/完成品...
  description    String?  // 盒況、缺件說明（富文本可沿用 RichTextEditor）
  imgs           String[] @default([]) // 實拍照，空的話用模型圖
  status         Int      @default(0)  // 上架中/已下架/已售完
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt
}

model Order {
  id              Int      @id @default(autoincrement())
  orderNo         String   @unique // 給金流用的訂單編號（綠界限 20 字元英數）
  userId          String?  @db.Uuid
  status          Int      // 見訂單狀態
  itemsTotal      Int
  shippingFee     Int
  total           Int
  receiverName    String
  receiverPhone   String
  receiverEmail   String
  shippingMethod  String   // 7-11/全家/宅配
  shippingAddress String?  // 宅配地址
  cvsStoreId      String?  // 超商門市代號
  cvsStoreName    String?
  trackingNo      String?
  paymentMethod   String   // 信用卡/ATM/超商代碼/取貨付款/銀行轉帳
  paidAt          DateTime?
  expiresAt       DateTime // 未付款逾時自動取消並釋放保留數量
  note            String?  // 買家備註
  adminNote       String?
  items           OrderItem[]
  payments        PaymentLog[]
  createdAt       DateTime @default(now())
}

model OrderItem {          // 下單當下的快照，之後改價/下架不影響訂單
  id        Int    @id @default(autoincrement())
  orderId   Int
  listingId Int
  title     String
  unitPrice Int
  quantity  Int
  imageUrl  String?
}

model PaymentLog {         // 金流通知原始紀錄，對帳與除錯用
  id        Int      @id @default(autoincrement())
  orderId   Int
  provider  String
  tradeNo   String?  // 金流商交易編號
  rtnCode   String
  payload   Json
  createdAt DateTime @default(now())
}
```

### 訂單狀態
- `待付款` → `已付款` → `已出貨` → `已完成`
- `待付款` 逾時 → `已取消`（釋放保留數量）
- `已付款` → `退款中` → `已退款`（回復庫存：把拆出的已賣出紀錄改回原狀態或手動處理，待確認）
- 取貨付款：`待出貨` → `已出貨` → `已取貨（=已付款）`/`未取貨退回`

## 4. 庫存與超賣防護
- 只有一件的商品很常見，兩個人同時結帳會超賣，結帳時要先「保留」：用條件式更新（`quantity - reserved >= 下單數量` 才把 `reserved` 加上去），寫法比照拆分 API 的條件式 `decrement`，條件不成立回 409。
- 訂單設 `expiresAt`（例如 30 分鐘；ATM/超商代碼依繳費期限），逾時未付款就取消並釋放 `reserved`；Netlify 可用 Scheduled Functions 定期清理，或在讀取商品時順便清理過期保留。
- 付款成功時在同一個 transaction 內：扣 `quantity` 與 `reserved` → 拆分購買紀錄成已賣出 → 訂單改已付款。
- 商品金額、運費一律由後端依 DB 重新計算，不採用前端傳來的價格。
- 如果同一批模型也同時掛在蝦皮或其他平台，任一邊賣出要手動下架另一邊；需要的話上架管理頁加「其他平台也有上架」的提醒標記。

## 5. 金流選擇
台灣個人/小賣家常見選項（費率以各家官網最新公告為準）：

| 方案 | 優點 | 缺點 |
|---|---|---|
| **綠界 ECPay（建議）** | 個人身分可申請；信用卡、ATM 虛擬帳號、超商代碼一次搞定；同一家還有超商物流（7-11/全家/萊爾富/OK）與取貨付款；文件與社群資源多 | 信用卡約 2~3% 手續費，ATM/超商代碼按筆收費；需審核網站內容 |
| 藍新 NewebPay | 支付方式齊全 | 物流需另外整合，個人申請條件較嚴 |
| LINE Pay / 街口 | 買家付款方便 | 只是付款工具之一，通常需公司或商家資格 |
| 銀行轉帳（手動對帳） | 零手續費、最快上線 | 要人工核對入帳、買家體驗差、無法自動化 |
| Stripe | 開發體驗最好 | 不支援台灣商家註冊，不適用 |

- 建議路線：先做「銀行轉帳＋人工確認」當最小可用版本驗證有沒有買家，再接綠界（金流＋超商物流）。
- 串接要點（以綠界為例）：
  - 後端產生訂單後組參數並計算 `CheckMacValue`，前端用自動送出的表單導向綠界付款頁。
  - 付款結果以綠界 server-to-server 呼叫 `ReturnURL` 為準，後端驗證 `CheckMacValue`、比對金額與訂單編號後才改狀態，並回應 `1|OK`；前端 `OrderResultURL` 只負責顯示，不能當作付款成功依據。
  - 通知可能重送，處理要冪等（訂單已付款就直接回 OK、不重複扣庫存）。
  - 每筆通知都寫進 `PaymentLog`。
  - 金鑰（MerchantID、HashKey、HashIV）只放 server 端 `runtimeConfig`（非 `public`），測試與正式環境分開設定。
  - 先用綠界測試環境的測試商店代號完成整個流程，再切正式。
- 新 API 呼叫依 [CLAUDE.md](../../CLAUDE.md) 用 `fetchApiBase`/`useFetchApi`；商品列表若要 SEO（讓 Google 搜得到）用 `useFetchApi` 做 SSR。

## 6. 物流與運費
- 模型盒大小差異大，運費規則選一種：固定運費、依件數、滿額免運、依材積（超商有尺寸/重量上限，大盒只能宅配）。
- 超商取貨需要「選門市」：綠界提供電子地圖頁，選完會回傳門市代號到指定網址。
- 第一階段可先不串物流 API：owner 自己到超商寄件後手動填單號；第二階段再串自動產生寄件代碼。
- 模型易碎（尤其完成品），在商品頁註明包裝方式與運送損壞的處理方式。

## 7. 權限與安全
- 上架、改價、下架、訂單管理的 API 第一行呼叫 `requireOwner`（見 [model-permissions.md](../model-permissions.md)）。
- 這是全站第一次開放「一般買家寫入訂單」的例外（和收藏一樣，見 [favorites.md](../favorites.md)）：
  - 建立訂單 API 要驗證登入者（或訪客的 Email＋訂單編號）並限制頻率，避免有人狂建訂單鎖住庫存。
  - 查詢訂單 API 只回傳本人的訂單，owner 才能看全部。
- 金流通知 API 不需登入，但一定要驗證簽章。
- 收件人姓名、電話、地址屬於個資：只在必要頁面顯示，owner 後台列表遮罩部分資訊，訂單完成一段時間後評估是否清除。
- 現有 Prisma 直接連 DB，若有開 Supabase 的 REST/RLS，新資料表要確認不會被匿名讀取。

## 8. 通知
- 買家：下單成功（含付款資訊）、付款成功、已出貨（含單號）。
- owner：有新訂單、付款成功，讓你能盡快出貨。
- Supabase Auth 的寄信只用於登入驗證，交易通知需另選寄信服務（例如 Resend、SendGrid，免費額度通常夠用）。
- owner 即時通知可用 Email、Discord Webhook 或 LINE Messaging API（LINE Notify 已停止服務）。

## 9. 你需要知道的事（非技術面）
- **手續費不會歸零**：綠界刷卡仍約 2~3%，加上物流費；只是通常比蝦皮的成交手續費＋金流費低，上線前用自己的平均客單價實際算一次差額。
- **流量要自己帶**：蝦皮有現成買家，自己的網站沒有。要準備導流管道：模型相關 FB 社團、PTT、Instagram、Threads，貼文附商品連結。
- **買家信任**：沒有平台評價與履約保障，陌生買家會猶豫。降低門檻的方式：超商取貨付款、清楚的實拍照與盒況說明、公開聯絡方式、展示自己的完成品（本站既有展示頁是加分）。
- **稅務**：出售自用的二手物品一般不視為營業；但若是持續「買進再轉賣」，可能被認定為營業行為，網路銷售月銷售額達營業稅起徵點（銷售貨物每月 NT$10 萬）需辦理稅籍登記。實際認定以國稅局為準，量大前先詢問。
- **法規文件**：網站要有服務條款、隱私權政策（個資法要求告知蒐集目的與使用範圍）、退換貨政策；金流商審核也會看。是否適用消保法七日猶豫期取決於是否被認定為「企業經營者」，建議直接在條款寫明退換貨規則。
- **金流商審核時程**：申請綠界需要身分證/銀行帳戶、網站需能看到商品與條款頁，審核需要數個工作天，開發時並行申請。
- **客服與售後**：要準備處理「缺件、運送破損、超商未取貨退回」的流程與聯絡管道（Email 或 LINE 官方帳號）。
- **對帳**：每月對一次綠界撥款明細與站內訂單，`PaymentLog` 就是為了這個保留。

## 10. 實作階段建議

| 階段 | 內容 | 驗收 |
|---|---|---|
| 0 | 申請綠界帳號（並行）、撰寫條款頁 | 拿到測試/正式金鑰 |
| 1 | Prisma 新表、上架管理、商品列表/明細頁 | owner 可上架，訪客看得到商品 |
| 2 | 購物車、結帳、保留庫存、銀行轉帳訂單、owner 訂單管理 | 可完整下單並由 owner 手動確認付款，庫存自動拆成已賣出 |
| 3 | 綠界金流（信用卡/ATM/超商代碼）、付款通知、逾時取消 | 測試環境三種付款都能走完並正確回寫 |
| 4 | 超商門市選擇、取貨付款、Email 通知 | 買家可選門市，收到通知信 |
| 5 | 第二階段功能（物流 API、退款 API、優惠碼） | 依需求再拆 |

- 測試：保留數量計算、運費計算、拆分已賣出（含整筆售完分支）、`CheckMacValue` 產生與驗證都拆成 `utils/` 或 `server/utils/` 純函式，依 [CLAUDE.md](../../CLAUDE.md) 測試規則補 vitest 測試，假資料放 `test/fixtures/`。

## 11. 待確認問題
1. 結帳是否一定要登入？還是開放訪客結帳（用 Email＋訂單編號查詢）？
2. 第一階段要不要先做「銀行轉帳＋人工確認」，還是直接接綠界？
3. 金流商確定用綠界嗎？是否已有綠界帳號？用個人還是公司/行號身分申請？
4. 物流方式要提供哪些：7-11、全家、宅配、面交？是否要取貨付款？
5. 運費規則：固定運費、依件數、滿額免運，還是每個商品自訂運費？
6. 一筆訂單能不能買多件不同商品（需要購物車），還是一單一件即可？
7. 售價是否允許「議價」或「出價」，還是一律直購定價？
8. 可上架的狀態有哪些：只有「未組裝/未入庫」，還是「已組裝/完成品」也能賣？
9. 退款後庫存要自動改回原狀態，還是由 owner 手動處理？
10. 同一批模型是否也會同時在蝦皮/其他平台販售（影響是否需要超賣提醒）？
11. 購物頁要不要出現在首頁/NavBar 的主要位置，和現有展示頁的關係（展示頁是否顯示「此模型販售中」連結）？
12. 是否需要開立發票（若之後辦稅籍登記，綠界有電子發票服務可串）？
