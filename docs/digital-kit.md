# 數位組裝套件（數位小禮物）

站長送給會員的 3D 數位組裝模型：收禮者從板件剪下零件、組裝、上色、貼水貼，完成後可下載、分享完成圖或開公開展示頁。可以站長手動送，或設「買就送」活動在確認入帳時自動送。

## 套件定義
- 每盒套件是 [server/kits/](../server/kits/) 底下的一份資料（型別見 [types/digitalKit.ts](../types/digitalKit.ts)），在 [server/kits/index.ts](../server/kits/index.ts) 註冊；只放 server 端，經 API 給收禮者與站長，不要在前端程式 import。
- 內容：板件（塑膠原色、大小、內部料架）、零件（編號、形狀、板件上的位置與湯口、組裝位置與上一層零件）、說明書步驟、色盤、水貼紙、水貼大小範圍。
- 座標系 y 朝上、模型正面朝 +z，rotation 單位是「度」；零件形狀用基本形狀（圓角方塊、圓柱、球、膠囊）拼成，`fixedColor` 的部分（護目鏡、噴嘴）不受上色影響。
- 湯口只寫零件邊緣的點與方向，線段由 [utils/digitalKit.ts](../utils/digitalKit.ts) 的 `computeKitGateSegment` 延伸到最近的料架或外框；剪零件畫面依螢幕寬度自動並排或上下排板件。
- 水貼圖案用結構化設定（文字、斑馬線、星星、圓形標誌、條紋、愛心），由 [utils/kitDecalArt.ts](../utils/kitDecalArt.ts) 畫到 canvas，不接受任意 SVG/HTML。
- 零件的 `glb` 欄位保留給之後用 Blender 做的 GLB 模型，目前畫面還不會讀取。

### 新增一盒套件
1. 在 `server/kits/` 新增檔案（可沿用 `HOBBY_PALETTE` 色盤），放進 `server/kits/index.ts` 的清單；`slug` 一旦送出就不要改（送禮紀錄靠它對應）。
2. 跑 `npm run test`：[test/server/kits.test.ts](../test/server/kits.test.ts) 會檢查編號不重複、上一層零件存在且不循環、湯口有長度且在框內、說明書步驟剛好涵蓋每個零件且上一層在前。
3. 到後台「數位套件」試玩一次，確認板件排版、組裝位置與水貼都正常。
- 修改已送出的套件時，舊進度裡不存在的零件、湯口、顏色、水貼會在讀取時被濾掉（`parseKitProgress`），不要把既有零件 id 改成別的零件。

## 組裝規則（[utils/digitalKit.ts](../utils/digitalKit.ts)）
- 流程：剪零件 → 組裝 → 上色 → 水貼 → 完成，階段可以隨時來回切換；全部裝上時自動切到上色。
- 剪零件：零件的湯口全部剪斷才算取下（`isPartFree`）；清單上的「剪下」一次剪完一個零件，給點不到湯口或用鍵盤的人。
- 打磨（選做）：取下的零件在湯口位置留著小凸點（湯口痕），點模型上的凸點或按清單上的「打磨」磨掉，可一次全部打磨；沒磨也能完成，完成面板會提醒還有幾個零件沒磨。進度存在 `sanded`，只接受已取下的零件，舊進度沒有這個欄位時當成都沒打磨。
- 組裝（`getKitAttachBlocker`）：要先取下、上一層零件要先裝上；說明書模式另外只能裝目前步驟（`getCurrentKitStep`）的零件。操作是「零件盤選零件 → 點模型上發光的安裝位置」，面板另有「直接裝上」按鈕。
- 第一次進工作台先選自由／說明書模式，之後可以切換。
- 上色：整個零件換成色盤顏色，質感分消光／亮面／金屬；可還原塑膠原色或同色套用到全部已組裝零件。
- 水貼：選水貼紙再點模型表面貼上（位置存零件座標），可調大小、角度、撕掉；每份最多 `KIT_DECALS_MAX` 張，只能貼在已組裝零件上。
- 完成：全部零件裝上（`isKitComplete`）；完成圖用目前視角重畫並疊上工作台的漸層背景；「分享完成圖」在支援分享檔案的裝置叫出系統分享，不支援時改成下載；重組會清空所有進度並關閉公開展示頁。

## 進度儲存
- 收禮者的進度存在 `DigitalKitGift.progress`，[composables/useKitAutosave.ts](../composables/useKitAutosave.ts) 停手 1.5 秒自動存、關閉分頁前有未存變動會提醒；網路或伺服器錯誤、逾時、頻率限制稍後重試，禮物被收回、登入過期等重試也不會成功的錯誤（`isKitSaveRetryable`）就停止自動存檔並在畫面上說明原因。
- server 端一律用 `parseKitProgress` 檢查整理後才存：只接受這盒有的湯口、零件、顏色、水貼，組裝清單依規則重算（沒剪下或上一層沒裝的不算），數值夾在範圍內。
- 第一次全部裝完記下 `completedAt`；存進度時沒有全部裝上就清掉公開展示頁代碼。
- 站長試玩用同一個工作台，進度不儲存。

## 送禮與收禮
- 站長在會員管理勾選會員按「送數位套件」（[components/Member/GrantKitModal.vue](../components/Member/GrantKitModal.vue)），可附祝福（純文字，最多 `KIT_GIFT_MESSAGE_MAX_LENGTH` 字）；一次最多 `KIT_GRANT_MAX` 位（與發券相同），只送 Email 已驗證的帳號，同一盒每人一次，新收到的寄通知信（[utils/digitalKitMail.ts](../utils/digitalKitMail.ts)）。
- 後台「數位套件」頁列出每盒的送出、拆封（收禮者按下拆禮盒）、完成與公開狀態，可試玩、收回（連同進度與展示頁刪除）；已從 `server/kits` 移除的套件，禮物另外列成「已下架的套件」，只能收回。禮物狀態標籤用 [components/DigitalKit/GiftStatusBadge.vue](../components/DigitalKit/GiftStatusBadge.vue)（`getKitGiftStatus`）。
- 收禮者在頭像選單「我的禮物」看到禮物，未拆封的用金色發光外框；有未拆封禮物時頭像右上角顯示紅點、選單項目顯示數量（[composables/useGiftNotice.ts](../composables/useGiftNotice.ts)，我的禮物頁讀到清單、打開禮物後直接更新）；第一次進來先看拆禮盒畫面（[components/DigitalKit/GiftBox.vue](../components/DigitalKit/GiftBox.vue)），做過的直接進工作台。

## 買就送活動（[utils/kitCampaign.ts](../utils/kitCampaign.ts)）
- 站長在後台「數位套件」頁的「買就送活動」新增（[components/DigitalKit/CampaignEditModal.vue](../components/DigitalKit/CampaignEditModal.vue)）：要送的套件、只有站長看得到的名稱、買家看到的活動名稱、祝福、期間（開始日與結束日都必填）、活動商品（新加入的要上架中）。
- 送禮時機：站長對訂單按「確認入帳」後（[server/utils/order.ts](../server/utils/order.ts) 的 `runOrderAction` 呼叫 [server/utils/kitCampaign.ts](../server/utils/kitCampaign.ts) 的 `grantOrderCampaignKits`），訂單成立時間在期間內、含任一活動商品、活動目前仍啟用就送（`matchKitCampaigns`）；期間內下單、活動結束後才確認入帳的照樣送。
- 每人每盒一份：已經有這盒（站長送過或之前的訂單送過）就略過；同一盒有多個活動符合時只算最早建立的；帳號已刪除或 Email 未驗證不送。送出的禮物記下 `campaignId`、`orderId`，通知信說明是哪個活動。
- 送禮失敗只記錄在 server log，不影響確認入帳；退款、取消不收回已送的禮物（要收回就在後台手動收回）。
- 停用或刪除活動後，之後確認入帳的訂單不再送，前台也不再宣傳；已送出的禮物保留。
- 後台活動列表顯示活動商品有幾個還在上架；進行中或尚未開始的活動有商品下架時提醒，全部下架時警告前台不會宣傳（`getKitCampaignListingWarning`）。送禮紀錄標出來源活動與訂單編號，點了到訂單管理找到那筆訂單。
- 收禮者的「我的禮物」標示「參加「活動名稱」活動獲得」，只帶買家看到的活動名稱（活動刪除後不顯示）。
- 前台宣傳（[composables/useKitGiftPromotions.ts](../composables/useKitGiftPromotions.ts)，只在瀏覽器端載入，同一個請求共用，超過 5 分鐘換頁時重抓）：商品卡片顯示「買就送數位模型」標籤，商品頁、購物車與結帳頁用 [components/Shop/KitGiftNotice.vue](../components/Shop/KitGiftNotice.vue) 說明會送哪一盒（購物車同一盒只列一次）。

## 公開展示頁
- 收禮者完成後自己開關；網址 `/kit/<代碼>`，代碼是 server 產生的亂數（`createShareToken`），關閉後舊網址失效。
- 只回套件、進度、收禮者自己設的暱稱與完成時間，不回 Email、userId、祝福；頁面不收錄（`robots.txt` 擋 `/kit/` 並加 noindex）。

## API 與權限
- 站長（第一行 `requireOwner`）：`GET /api/admin/digital-kits`（清單＋送禮紀錄）、`GET /api/admin/digital-kits/[slug]`（試玩）、`POST /api/admin/digital-kits/[slug]/gifts`（送禮）、`DELETE /api/admin/digital-kits/gifts/[id]`（收回）。
- 收禮者（userId 取自 token，不是自己的禮物一律 404）：`GET /api/me/gifts`、`GET /api/me/gifts/[id]`（只讀）、`POST /api/me/gifts/[id]/open`（拆禮盒時記拆封時間）、`PUT /api/me/gifts/[id]/progress`、`PUT /api/me/gifts/[id]/share`；寫入有頻率限制（拆封與存進度共用 `KIT_PROGRESS_RATE_LIMIT`、展示頁 `KIT_SHARE_RATE_LIMIT`），先檢查頻率再查禮物，查不到的 id 也會計次。
- 收禮者另有 `GET /api/me/gifts/unopened`（未拆封數，頭像紅點用）。
- 買就送活動（站長，第一行 `requireOwner`）：`GET`／`POST /api/shop/kit-campaigns`、`PUT`／`DELETE /api/shop/kit-campaigns/[id]`；放在 `/api/shop` 底下，寫入成功後公開快取自動清除。
- 公開：`GET /api/kit-showcase/[token]`；`GET /api/shop/kit-promotions`（進行中的活動，走公開快取 `kit-promotions`，只回活動名稱、套件名稱、期間與上架中的活動商品，不含站長名稱、祝福與送出份數）。
- 資料表 `DigitalKitGift`、`DigitalKitCampaign` 開啟 RLS 不建 policy（SQL：[prisma/sql/digital-kit-gifts.sql](../prisma/sql/digital-kit-gifts.sql)、[prisma/sql/digital-kit-campaigns.sql](../prisma/sql/digital-kit-campaigns.sql)，依序執行）。

## 畫面
- 3D 畫面：[composables/useKitScene.ts](../composables/useKitScene.ts)（Three.js，只在瀏覽器端建立，只負責呈現與回報點擊）；工作台 [components/DigitalKit/Workshop.vue](../components/DigitalKit/Workshop.vue) 用 `Lazy` 前綴載入，Three.js 不進其他頁面的程式包；唯讀展示用 [components/DigitalKit/Viewer.vue](../components/DigitalKit/Viewer.vue)。
- 動畫（零件掉落、飛入安裝、安裝位置閃爍、完成自動旋轉、拆禮盒）在 `prefers-reduced-motion: reduce` 時停用。
