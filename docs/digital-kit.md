# 數位組裝套件（數位小禮物）

站長送給會員的 3D 數位組裝模型：收禮者從板件剪下零件、組裝、上色、貼水貼、擺姿勢，完成後可拍照（預覽後儲存、分享）或開公開展示頁。可以站長手動送、設「買就送」活動在確認入帳時自動送，或放進節慶禮讓會員自己領（見 [festival-gift.md](festival-gift.md)）；同一盒可以重複送給同一個人（像同一款模型買好幾盒做不同塗裝）。

## 套件定義
- 每盒套件是 [server/kits/](../server/kits/) 底下的一份資料（型別見 [types/digitalKit.ts](../types/digitalKit.ts)），在 [server/kits/index.ts](../server/kits/index.ts) 註冊；只放 server 端，經 API 給收禮者與站長，不要在前端程式 import。
- 內容：板件（塑膠原色、大小、內部料架）、零件（編號、形狀、板件上的位置與湯口、組裝位置與上一層零件）、說明書步驟、色盤、水貼紙、水貼大小範圍、難度（`difficulty`，1～5 顆星，用 [components/DigitalKit/Difficulty.vue](../components/DigitalKit/Difficulty.vue) 顯示）、產品封繪設定（`boxArt`）。
- 座標系 y 朝上、模型正面朝 +z，rotation 單位是「度」；零件形狀用基本形狀（圓角方塊、圓柱、球、膠囊）拼成，`fixedColor` 的部分（護目鏡、噴嘴）不受上色影響。
- 塗裝區（`zones`）：零件可以分成幾個塗裝區（例如頭盔／耳朵），每個可上色的形狀用 `zone` 指定屬於哪一區；沒有 `zones` 的零件只能整個上色。
- 可動關節（`joint`）：繞 `axis` 轉、轉軸過 `pivot`（零件組裝座標，省略時用零件原點），角度限制在 `min`～`max`；子零件跟著上一層一起轉（例如步槍跟著右手）。
- 湯口只寫零件邊緣的點與方向，線段由 [utils/digitalKit.ts](../utils/digitalKit.ts) 的 `computeKitGateSegment` 延伸到最近的料架或外框；剪零件畫面依螢幕寬度自動並排或上下排板件。
- 水貼圖案用結構化設定（文字、斑馬線、星星、圓形標誌、條紋、愛心），由 [utils/kitDecalArt.ts](../utils/kitDecalArt.ts) 畫到 canvas，不接受任意 SVG/HTML。
- 零件的 `glb` 欄位保留給之後用 Blender 做的 GLB 模型，目前畫面還不會讀取。

### 產品封繪
- 用 3D 模型自動畫：`boxArt` 指定系列編號、標語、特色標示、配色、鏡頭方向，以及封繪上模型的塗裝、姿勢與水貼；版面由 [utils/kitBoxArt.ts](../utils/kitBoxArt.ts) 的 `drawKitBoxArt` 畫（標題、難度星星、零件數也畫在盒子上）。
- 封繪是靜態圖 `public/kits/box-art/<slug>.webp`（網頁用，網址 `getKitBoxArtUrl`）與 `<slug>.jpg`（通知信用的 600px 小圖，網址 `getKitBoxArtMailUrl`），用 `npm run kit:box-art`（[scripts/kit-box-art.mjs](../scripts/kit-box-art.mjs)，用本機 Chrome 無頭模式畫，找不到 Chrome 時設 `CHROME_PATH`）產生並 commit；網頁顯示用 [components/DigitalKit/BoxArt.vue](../components/DigitalKit/BoxArt.vue)（寬度與圓角由呼叫端用 class 給）。
- 出現在拆禮盒畫面、我的禮物清單、後台數位套件頁、送禮彈窗、前台買就送宣傳與送禮通知信。

### 新增一盒套件
1. 在 `server/kits/` 新增檔案（可沿用 `HOBBY_PALETTE` 色盤），放進 `server/kits/index.ts` 的清單；`slug` 一旦送出就不要改（送禮紀錄靠它對應）。
2. 跑 `npm run kit:box-art` 產生封繪，打開圖檔確認模型角度、水貼沒被擋住。
3. 跑 `npm run test`：[test/server/kits.test.ts](../test/server/kits.test.ts) 會檢查編號不重複、上一層零件存在且不循環、湯口有長度且在框內、說明書步驟剛好涵蓋每個零件且上一層在前、塗裝區與關節設定、難度範圍、封繪圖檔存在。
4. 到後台「數位套件」試玩一次，確認板件排版、組裝位置、塗裝區、關節與水貼都正常。
- 修改已送出的套件時，舊進度裡不存在的零件、湯口、顏色、水貼、關節會在讀取時被濾掉（`parseKitProgress`），不要把既有零件 id 改成別的零件；改了模型外觀記得重跑封繪。

## 組裝規則（[utils/digitalKit.ts](../utils/digitalKit.ts)）
- 流程：剪下與組裝 → 上色 → 水貼 → 擺姿勢（只有套件有可動關節時出現）→ 完成（`getKitStages`），階段可以隨時來回切換；全部裝上時只提示，不自動換階段。
- 工作台一打開就是全螢幕（[components/DigitalKit/Workshop.vue](../components/DigitalKit/Workshop.vue)）：蓋滿整個視窗、頁面不捲動，支援的瀏覽器（電腦、Android）在第一次點畫面時再進入瀏覽器全螢幕（一定要由點擊觸發；使用者自己退出後不再自動進入）；右上「縮小」回到頁面裡的版面（可改作品名稱、回上一頁），再按「全螢幕」放大；電腦按過縮小或放大記在瀏覽器，下次打開照上次的選擇；手機與平板（小於 `lg` 的版面）每次打開都是全螢幕，縮小只算這一次。全螢幕時換頁（上一頁、手機返回手勢）先跳確認，頁面版面不確認。收禮者與站長試玩共用。
- 3D 畫面取景時扣掉上方引導列與下方工具列（零件列、色盤等）的高度（`useKitScene` 的 `setInsets`），板件、模型不會被蓋住；使用者自己調過鏡頭後工具列高度改變不重新取景。
- 板件畫面是平的：單指（左鍵）拖曳是移動畫面、不旋轉，看得到上下左右的板件，雙指捏合或滾輪縮放；模型畫面照常單指旋轉、雙指移動。移動畫面時鏡頭中心限制在目前畫面的板件或模型範圍內，不會整片拖出畫面。
- 剪下與組裝在同一個畫面，用「板件／模型」切換 3D 畫面；畫面上方的引導列用文字說明下一步要做什麼（`getKitNextAction`、`describeKitNextAction`），並在畫面上標出下一個要剪的零件：板件上的零件有橘紅色光暈外框、塑膠部分呼吸發光（固定顏色的眼睛、燈維持原色）、上方有浮動箭頭，湯口黃色閃爍（減少動態效果時改成靜態），要裝的零件在模型上的位置發光、上方有同樣的浮動箭頭。
- 使用者不需要自己找「板件／模型」切換：剛剪下的零件就是下一個要裝的時自動切到模型，裝上後下一步要剪、零件列也空了就自動切回板件（使用者自己按切換就取消這次自動切換）；下一步不在目前畫面時，引導列帶「去板件剪」「去裝上」按鈕（手機也顯示），模型畫面零件列空著又還有零件要剪時，零件列也放「去板件剪」按鈕。
- 剪零件：零件的湯口全部剪斷才算取下（`isPartFree`），剪斷時有零件彈開動畫與剪刀音效（[composables/useKitSound.ts](../composables/useKitSound.ts)，可關閉）；點板件上還沒剪下的零件會提示要先剪湯口。清單上的「剪下」一次剪完一個零件，給點不到湯口或用鍵盤的人。
- 打磨（選做）：取下的零件在湯口位置留著小凸點（湯口痕），點模型上的凸點或按清單上的「打磨」磨掉，可一次全部打磨；沒磨也能完成，完成面板會提醒還有幾個零件沒磨。進度存在 `sanded`，只接受已取下的零件，舊進度沒有這個欄位時當成都沒打磨。
- 組裝（`getKitAttachBlocker`）：要先取下、上一層零件要先裝上，不限說明書步驟，想先裝哪個都可以；引導（提示列寫出步驟、零件列標「這一步」、安裝位置發光）照說明書目前步驟（`getCurrentKitStep`），先裝了後面步驟的零件，引導仍回到還沒做完的步驟。步驟說明與對照圖（由 3D 模型自動畫，這一步的零件 → 裝好後新零件發亮）收在 3D 畫面右下的「說明書」按鈕（[components/DigitalKit/StepGuide.vue](../components/DigitalKit/StepGuide.vue)），打開時停在目前步驟（全部裝完停在最後一步），可以前後翻，翻到哪一步才畫那一步的對照圖。操作是把畫面下方零件列（[components/DigitalKit/PartStrip.vue](../components/DigitalKit/PartStrip.vue)）的零件拖到模型上發光的位置放開，或直接點發光的位置（裝引導下一步的零件，點選零件列的零件則改裝那一個）；前兩次組裝時零件列要裝的零件疊上「往上拖」動畫提示；放錯位置會彈回並說明原因。
- 邊做邊教：剪湯口、裝零件、選零件上色、選顏色、選水貼、貼水貼、擺姿勢，每個動作第一次出現時，在要操作的位置旁邊跳出提示泡泡（[components/DigitalKit/CoachTip.vue](../components/DigitalKit/CoachTip.vue)，何時出現由 `getKitCoachTipId` 判斷），做過一次或按「知道了」就記在瀏覽器不再出現；完整的三頁操作教學（[components/DigitalKit/TutorialModal.vue](../components/DigitalKit/TutorialModal.vue)）只在按畫面上的「？」時打開。
- 每個階段畫面上方都有黃色引導列說明現在要做什麼；上色、水貼、擺姿勢做過事後，引導列帶前往下一階段的按鈕（`getKitNextStage`，沒有可動關節時水貼之後直接完成），底部工具列的下一步按鈕也閃動光暈提醒；還沒組裝就帶「去組裝」；3D 畫面的「手勢」按鈕隨時可看手機／電腦的旋轉、縮放、移動畫面操作（[components/DigitalKit/GestureGuide.vue](../components/DigitalKit/GestureGuide.vue)）。
- 手機版的操作面板是底部面板，有收起／一般／拉高三段（往上下拉或點把手切換），收起時 3D 畫面拉高。剪下與組裝、上色、水貼、擺姿勢時工具直接放在 3D 畫面底部，面板預設不顯示：組裝是零件列（[components/DigitalKit/PartStrip.vue](../components/DigitalKit/PartStrip.vue)），提示列縮成一行（`describeKitNextAction` 的精簡版）；上色是色盤（[components/DigitalKit/PaintStrip.vue](../components/DigitalKit/PaintStrip.vue)，點模型選零件後選塗裝區、顏色、質感）；水貼是水貼紙列（[components/DigitalKit/DecalStrip.vue](../components/DigitalKit/DecalStrip.vue)），擺姿勢是可動部位列（[components/DigitalKit/PoseStrip.vue](../components/DigitalKit/PoseStrip.vue)，點部位或直接拖模型選取，滑桿微調、回正），四者共用外框與「下一步」按鈕 [components/DigitalKit/StripShell.vue](../components/DigitalKit/StripShell.vue)；較少用的功能（進度、零件清單、同色套用到全部等）收在畫面上的清單按鈕，打開完整面板，從清單裝上零件或選了水貼紙後自動收回。
- 上色：選零件後選整個零件或某個塗裝區（也可以直接點模型上的那一區），換成色盤顏色，質感分消光／亮面／金屬；可還原塑膠原色或同色套用到全部已組裝零件。顏色存在 `paints`，key 是零件 id 或「零件 id:塗裝區」（`kitPaintKey`）；塗裝區沒有自己的顏色時沿用整個零件的顏色（`getKitPaint`），舊進度整個零件的顏色會套到所有塗裝區。
- 上色面板與畫面上的色盤共用 [composables/useKitPaintPicker.ts](../composables/useKitPaintPicker.ts)（目前塗裝、質感沿用規則，上一次選的質感由工作台提供一份兩邊共用），色票、塗裝範圍、質感標籤共用 [components/DigitalKit/PaletteSwatch.vue](../components/DigitalKit/PaletteSwatch.vue)、[ZoneChips.vue](../components/DigitalKit/ZoneChips.vue)、[OptionChip.vue](../components/DigitalKit/OptionChip.vue)（`compact` 是畫面上的小尺寸）；工作台記住上一次塗的顏色＋質感，選到別的範圍時兩邊都有「套用上一個」按鈕（[components/DigitalKit/LastPaintButton.vue](../components/DigitalKit/LastPaintButton.vue)），水貼紙縮圖共用 [composables/useKitDecalThumbnails.ts](../composables/useKitDecalThumbnails.ts)。
- 水貼：選水貼紙再點模型表面貼上（位置存零件座標），像實體水貼一樣整張投影到這個零件的所有部位（不只點到的那一塊，超出的部分延伸到旁邊的部位、不會被裁掉或擋住；跟貼上方向幾乎平行的側面不貼，避免拉長的條紋），不會跨到別的零件（擺姿勢時跟著零件動）；選中的水貼在 3D 畫面上有外框與把手，可直接按住拖動換位置、拖把手旋轉／縮放、按叉叉撕掉（[components/DigitalKit/DecalHandles.vue](../components/DigitalKit/DecalHandles.vue)，把手與水貼保持最小距離，水貼很小時也不會蓋住水貼、彼此不重疊，超出畫面或進到底部工具列時往內收；按住的位置跟水貼中心的距離拖動時不變，拖動時每一格畫面最多更新一次位置（每次都會重建水貼網格）；被模型擋住（貼在背面）的水貼點不到也拖不到，已選好新水貼紙時按住舊水貼不會拖動它；把手支援方向鍵；位置由 `useKitScene` 的 `getDecalScreen` 畫面重畫時換算），面板上的滑桿也能調；每份最多 `KIT_DECALS_MAX` 張，只能貼在已組裝零件上。
- 擺姿勢：用滑桿或直接在 3D 畫面拖動零件調整關節角度（[components/DigitalKit/PosePanel.vue](../components/DigitalKit/PosePanel.vue)），存在 `poses`（夾在關節範圍內、取到小數一位，0 不存）；完成圖與公開展示頁都照姿勢呈現。
- 完成：全部零件裝上（`isKitComplete`）後是拍照模式：工作台的模型不自動旋轉（公開展示頁照樣旋轉），3D 畫面疊上相機觀景窗與快門（[components/DigitalKit/Viewfinder.vue](../components/DigitalKit/Viewfinder.vue)），使用者自己轉好角度再按快門；照片用目前視角重畫並疊上工作台的漸層背景（觀景窗框線不會拍進去），拍完先顯示預覽（[components/DigitalKit/PhotoModal.vue](../components/DigitalKit/PhotoModal.vue)），滿意再儲存或分享、不滿意重拍：電腦直接下載，觸控裝置教長按圖片存到相簿（iOS 的下載只會存到「檔案」），支援分享檔案的裝置另有系統分享；手機版進到完成階段時底部面板預設收起，快門不被蓋住；重組會清空所有進度並關閉公開展示頁。

## 進度儲存
- 收禮者的進度存在 `DigitalKitGift.progress`，[composables/useKitAutosave.ts](../composables/useKitAutosave.ts) 停手 1.5 秒自動存、關閉分頁前有未存變動會提醒；網路或伺服器錯誤、逾時、頻率限制稍後重試，禮物被收回、登入過期等重試也不會成功的錯誤（`isKitSaveRetryable`）就停止自動存檔並在畫面上說明原因。
- server 端一律用 `parseKitProgress` 檢查整理後才存：只接受這盒有的湯口、零件、顏色、塗裝區、水貼、關節，組裝清單依規則重算（沒剪下或上一層沒裝的不算），數值夾在範圍內；舊進度的階段 `cut` 讀成 `build`，舊的組裝方式欄位 `mode` 直接丟掉。
- 第一次全部裝完記下 `completedAt`；存進度時沒有全部裝上就清掉公開展示頁代碼。
- 站長試玩用同一個工作台，進度不儲存。

## 送禮與收禮
- 站長在會員管理勾選會員按「送數位套件」（[components/Member/GrantKitModal.vue](../components/Member/GrantKitModal.vue)），可附祝福（純文字，最多 `KIT_GIFT_MESSAGE_MAX_LENGTH` 字）；每人一盒，一次最多 `KIT_GRANT_MAX` 位（與發券相同），只送 Email 已驗證的帳號，收到的寄通知信（[utils/digitalKitMail.ts](../utils/digitalKitMail.ts)，純文字＋附封繪與拆禮物按鈕的 HTML 版，HTML 版的文字一律經 [utils/escapeHtml.ts](../utils/escapeHtml.ts) 的 `escapeHtml`）。
- 同一盒可以重複送：彈窗列出每位勾選會員已經有幾盒，有人已經有就先跳確認再送。
- 限量：後台每盒可設限量總數（[components/DigitalKit/StockModal.vue](../components/DigitalKit/StockModal.vue)，存在 `DigitalKitSetting.stockLimit`，null 不限），手動送、所有活動、販售與模幣兌換合計；已用份數是已送出的禮物加上尚未確認付款的數位套件訂單保留的份數（server 用 [server/utils/digitalKit.ts](../server/utils/digitalKit.ts) 的 `kitStockQueries`／`toKitStock`／`lockKitStock`，站長畫面用 `getAdminKitUsed`／`getAdminKitRemaining`），剩下的盒數不夠送給勾選的所有人時整批不送（前端先擋、server 再擋），收回的禮物與取消、逾期的訂單會還回名額；可以設得比已用的少，代表不再送出或販售。
- 後台「數位套件」頁列出每盒的封繪、難度、販售狀態、限量／已送出／待付款保留／剩餘、拆封（收禮者按下拆禮盒）、完成與公開狀態，可試玩、設定限量、收回（連同進度與展示頁刪除）；已從 `server/kits` 移除的套件，禮物另外列成「已下架的套件」，只能收回。禮物狀態標籤用 [components/DigitalKit/GiftStatusBadge.vue](../components/DigitalKit/GiftStatusBadge.vue)（`getKitGiftStatus`）。
- 收禮者在頭像選單「我的禮物」看到禮物（封繪、難度、狀態），未拆封的用金色發光外框；有未拆封禮物時頭像右上角顯示紅點、選單項目顯示數量（[composables/useGiftNotice.ts](../composables/useGiftNotice.ts)，開頁與換頁時由頭像選單的會員摘要 `GET /api/me/summary` 一起讀，我的禮物頁讀到清單、打開禮物後直接更新）；第一次進來先看拆禮盒畫面（[components/DigitalKit/GiftBox.vue](../components/DigitalKit/GiftBox.vue)，撕開包裝露出封繪），做過的直接進工作台。
- 同一盒有好幾份時，依收到順序自動編號（`numberKitGiftCopies`），收禮者可以幫每份取作品名稱（純文字，最多 `KIT_GIFT_TITLE_MAX_LENGTH` 字）；清單與禮物頁顯示 `getKitGiftCopyLabel`（有名稱用名稱，否則「第 N 盒」，只有一份不標）；我的禮物清單依套件分組（`groupKitGifts`），同一盒有好幾份時放在同一個框裡並標「共 N 盒」。

## 買就送活動（[utils/kitCampaign.ts](../utils/kitCampaign.ts)）
- 站長在後台「數位套件」頁的「買就送活動」新增（[components/DigitalKit/CampaignEditModal.vue](../components/DigitalKit/CampaignEditModal.vue)）：要送的套件、只有站長看得到的名稱、買家看到的活動名稱、祝福、期間（開始日與結束日都必填）、活動商品（新加入的要上架中）、送幾盒。
- 送幾盒（`getKitCampaignGrantCount`）：每張訂單送 `perOrder` 盒；勾選依件數倍增（`perItem`）時乘上訂單裡活動商品的件數；單張訂單最多 `KIT_CAMPAIGN_ORDER_GRANT_MAX` 盒；再受每人上限（`perUserLimit`，算這位買家在這個活動已拿到的份數）與套件剩下的限量限制。買家看到的說明用 `describeKitCampaignQuantity`。
- 送禮時機：站長對訂單按「確認入帳」後（[server/utils/order.ts](../server/utils/order.ts) 的 `runOrderAction` 呼叫 [server/utils/kitCampaign.ts](../server/utils/kitCampaign.ts) 的 `grantOrderCampaignKits`），訂單成立時間在期間內、含任一活動商品、活動目前仍啟用就送（`matchKitCampaigns`）；期間內下單、活動結束後才確認入帳的照樣送。
- 同一張訂單已經送過這個活動就不再送；同一盒有多個活動符合時各自計算（各有自己的盒數與每人上限），依建立順序送；帳號已刪除或 Email 未驗證不送。送出的禮物記下 `campaignId`、`orderId`，每個活動寄一封通知信，說明是哪個活動與送幾盒。
- 限量不超送：手動送禮與活動送禮都經 [server/utils/digitalKit.ts](../server/utils/digitalKit.ts) 的 `withKitStockLock`（一個交易要送好幾盒時在自己的交易裡依 slug 排序呼叫 `lockKitStock`，例如節慶禮），同一盒的送禮在交易內依序進行，讀剩下的盒數、檢查是否送過與寫入不會被同時送出的請求插隊（排隊等鎖時放寬交易等待與逾時，避免連續確認多筆訂單時送禮逾時）；新增送出套件的流程一律用它。
- 送禮失敗只記錄在 server log，不影響確認入帳；退款、取消不收回已送的禮物（要收回就在後台手動收回）。
- 停用或刪除活動後，之後確認入帳的訂單不再送，前台也不再宣傳；已送出的禮物保留。
- 後台活動列表顯示盒數規則、活動商品有幾個還在上架；進行中或尚未開始的活動有商品下架時提醒，全部下架時警告前台不會宣傳（`getKitCampaignListingWarning`）；套件限量送完或只剩 `KIT_STOCK_LOW_THRESHOLD` 盒以下時也提醒（`getKitCampaignStockWarning`）。送禮紀錄標出來源活動與訂單編號，點了到訂單管理找到那筆訂單。
- 收禮者的「我的禮物」標示「參加「活動名稱」活動獲得」，只帶會員看到的活動名稱（買就送與節慶禮都是，`findGiftSourceTitles`；活動刪除後不顯示）。
- 前台宣傳（[composables/useKitGiftPromotions.ts](../composables/useKitGiftPromotions.ts)，只在瀏覽器端載入，同一個請求共用，超過 5 分鐘換頁時重抓）：商品卡片顯示「買就送數位模型」標籤，商品頁、購物車與結帳頁用 [components/Shop/KitGiftNotice.vue](../components/Shop/KitGiftNotice.vue) 說明會送哪一盒與盒數（附封繪，符合的活動都列出；套件有設限量時才寫「數量有限、送完為止」）；套件限量送完的活動不宣傳。

## 販售（[utils/kitShop.ts](../utils/kitShop.ts)、[server/utils/kitShop.ts](../server/utils/kitShop.ts)）
- 只有本站賣：站長在後台「數位套件」頁按「販售設定」（[components/DigitalKit/SaleModal.vue](../components/DigitalKit/SaleModal.vue)，檢查用 `parseKitSaleSetting`）填售價、上架、模幣兌換價與商品說明（純文字，最多 `KIT_SALE_NOTE_MAX_LENGTH` 字，畫面用 `whitespace-pre-line` 顯示，不用 `v-html`），存在 `DigitalKitSetting` 的 `price`、`onSale`、`coinPrice`、`saleNote`；上架一定要有售價，下架不影響已成立的訂單。模幣兌換價至少 1 模幣（上限 `COIN_AMOUNT_MAX`），留空代表不能兌換，跟現金上架各自獨立；後台清單另列模幣兌換價。
- 商店列出「現金上架中，或有模幣兌換價」的套件（`isKitListedInShop`）；公開資料的 `price` 只在上架中才有值，沒上架是 null，代表只能用模幣兌換，商品頁不顯示購買按鈕與匯款說明。價格顯示用 [components/Shop/KitPrice.vue](../components/Shop/KitPrice.vue)（現金售價＋模幣兌換價，兩者都有時並排，跟著淺色/深色模式的彈窗傳 `tone="adaptive"`，窄欄小列表傳 `size="xs"`）。
- 前台：商店列表最後一個分頁「數位套件」（網址 `tab=digital`，卡片 [components/Shop/KitCard.vue](../components/Shop/KitCard.vue)，不受模型篩選影響；「全部」分頁在沒有套用品牌、類型、比例、題材篩選時也把套件排在最前面，關鍵字比對套件名稱與簡介）；商品頁 `/shop/kits/[slug]`（[pages/shop/kits/[slug].vue](../pages/shop/kits/[slug].vue)）只有封繪、難度、零件數、可動部位、水貼數與說明，不提供 3D 預覽；商品頁與結帳都標示 `KIT_NO_REFUND_NOTICE`。連到數位套件分頁用 `SHOP_DIGITAL_TAB_ROUTE`。
- 引導購買：要推薦商店的數位套件時用 [components/DigitalKit/ShopSuggest.vue](../components/DigitalKit/ShopSuggest.vue)（`cards` 商店卡片、`compact` 窄欄小列表、`link` 一行連結；挑選用 `pickShopKitSuggestions`：不推售完的，`exclude` 排除剛領到或正在玩的那盒，`prefer` 排前面；放在跟著淺色/深色模式的彈窗裡傳 `tone="adaptive"`），沒有可推薦的套件就不顯示。放在：節慶禮領取頁（見 [festival-gift.md](festival-gift.md)）、節慶禮橫幅已領取那一行下方、工作台組完後的完成面板與拍照預覽視窗（工作台的 `done`、`photo` 插槽，收禮者頁面才放，站長試玩不放；預覽視窗點了推薦連結先關掉預覽，再跳換頁確認）、我的禮物清單底部。
- 獨立結帳，不經購物車（[components/Shop/KitCheckoutModal.vue](../components/Shop/KitCheckoutModal.vue)，欄位白名單 `parseKitCheckoutInput`）：只能匯款、沒有收件人與運費、不適用優惠券與加購、不算進買就送與加購門檻；要登入且 Email 已驗證，一定要勾同意服務條款與「`KIT_NO_REFUND_CONSENT`」，同意時間存在 `Order.noRefundAgreedAt`；一筆最多 `KIT_ORDER_MAX_QUANTITY` 份，派發到下單者自己的帳號（買多份時沿用同一盒多份的自動編號）。
- 訂單沿用實體訂單的表與流程（`Order.shippingMethod` 存 `DIGITAL_SHIPPING_METHOD`，判斷用 `isDigitalOrder`；明細 `OrderItem.kitSlug` 有值、`modelId`／`sourcePurchaseInfoId` 為空）：回報匯款、付款期限、逾期取消、每人待付款筆數與件數上限都跟實體訂單相同。
- 建立訂單（`createKitOrder`）：價格、上架、全站休假、收款帳號、限量都以資料庫最新狀態為準，跟前端送來的 `expectedTotal` 不同回 409；在同一盒的送禮鎖裡檢查剩下的盒數，待付款、待確認入帳的訂單就佔住名額，取消或逾期（訂單狀態改變）自動還回。
- 站長確認入帳時在同一個交易裡派發（`dispatchOrderKits`，每份一盒，記下 `orderId`，同一張訂單不重複派發），訂單直接完成，不寄確認入帳信，改寄附封繪與拆禮物連結的派發通知（`buildKitGiftMail` 帶 `orderNo`）；頭像紅點照未拆封禮物顯示。數位訂單不能退款、追加運費或出貨。
- 模幣兌換（`redeemKitWithCoins`，全額兌換、一次一盒）：商品頁按鈕 [components/Shop/KitCoinRedeem.vue](../components/Shop/KitCoinRedeem.vue)，進頁面先讀最新餘額（`GET /api/me/coins`），餘額不足時按鈕直接寫還差多少（`getKitCoinShortfall`）並停用；按下用 `ConfirmModal` 列目前餘額、扣除與兌換後餘額，並說明兌換後不退回模幣；成功後更新 `useCouponNotice` 的 `coins`、跳提示並導到「我的禮物」。未登入導去登入，Email 未驗證提示先驗證。
- 兌換的 server 流程：Email 要已驗證；在同一盒的送禮鎖（`lockKitStock`）交易裡依序檢查最新的模幣兌換價（沒設定回 409）、前端帶來的 `expectedCoinPrice` 是否相同（不同回 409）、全站休假、剩下的盒數，再用 `trySpendCoins`（原因 `kit-redeem`，記下 `kitSlug`）條件式扣款，不足回 409「模幣餘額不足」，成功才建立禮物（不帶 `orderId`／`campaignId`，`coinSpent` 記下花了幾枚，後台送禮紀錄據此標「會員兌換」；同一盒多份照樣自動編號），算進限量；交易成功後寄派發通知（`buildKitGiftMail` 帶 `coinRedeemed`），回傳禮物 id、套件名稱、兌換價與最新餘額。會員兌換後不能退；站長收回兌換來的禮物時，同一個交易裡依 `coinSpent` 退回模幣（原因 `kit-revoke`）。
- 後台送禮紀錄標「購買：訂單編號」，我的訂單、訂單明細與站長訂單管理用 [components/Shop/Order/DigitalBadge.vue](../components/Shop/Order/DigitalBadge.vue) 標「數位」。

## 公開展示頁
- 收禮者完成後自己開關；網址 `/kit/<代碼>`，代碼是 server 產生的亂數（`createShareToken`），關閉後舊網址失效。
- 只回套件、進度、收禮者自己設的暱稱與完成時間，不回 Email、userId、祝福、作品名稱；頁面不收錄（`robots.txt` 擋 `/kit/` 並加 noindex）。

## API 與權限
- 站長（第一行 `requireOwner`）：`GET /api/admin/digital-kits`（清單＋送禮紀錄＋限量）、`GET /api/admin/digital-kits/[slug]`（試玩）、`POST /api/admin/digital-kits/[slug]/gifts`（送禮）、`PUT /api/admin/digital-kits/[slug]/settings`（限量）、`PUT /api/admin/digital-kits/[slug]/sale`（販售設定）、`DELETE /api/admin/digital-kits/gifts/[id]`（收回）；這些寫入會影響剩下的盒數與商店的數位套件，成功後清掉公開快取 `kit-promotions`、`festival-gifts`、`shop-kits`（[utils/publicCachePolicy.ts](../utils/publicCachePolicy.ts)）。
- 收禮者（userId 取自 token，不是自己的禮物一律 404）：`GET /api/me/gifts`、`GET /api/me/gifts/[id]`（只讀）、`POST /api/me/gifts/[id]/open`（拆禮盒時記拆封時間）、`PUT /api/me/gifts/[id]/progress`、`PUT /api/me/gifts/[id]/share`、`PUT /api/me/gifts/[id]/title`（作品名稱）；寫入有頻率限制（拆封與存進度共用 `KIT_PROGRESS_RATE_LIMIT`、展示頁 `KIT_SHARE_RATE_LIMIT`、作品名稱 `KIT_TITLE_RATE_LIMIT`），先檢查頻率再查禮物，查不到的 id 也會計次。
- 收禮者另有 `GET /api/me/gifts/unopened`（未拆封數，打開禮物後單獨重讀紅點用；開頁時的數字由 `GET /api/me/summary` 一起回，兩者共用 `unopenedGiftCountQuery`）。
- 買就送活動（站長，第一行 `requireOwner`）：`GET`／`POST /api/shop/kit-campaigns`、`PUT`／`DELETE /api/shop/kit-campaigns/[id]`；放在 `/api/shop` 底下，寫入成功後公開快取自動清除。
- 販售：公開 `GET /api/shop/kits`、`GET /api/shop/kits/[slug]`（走公開快取 `shop-kits`，只回套件摘要、售價、模幣兌換價、說明與是否售完，不回剩下幾盒與零件內容）；登入者 `POST /api/shop/kit-orders`（userId 與 Email 取自 token，Email 要已驗證，跟實體訂單共用下單頻率限制），放在 `/api/shop` 底下，下單與訂單動作成功後公開快取自動清除。
- 模幣兌換：登入者 `POST /api/shop/kits/[slug]/coin-redeem`（body 只讀 `expectedCoinPrice`；userId 與 Email 取自 token，Email 要已驗證，跟下單共用頻率限制 `enforceOrderCreateRateLimit`）；成功後只清公開快取 `kit-promotions`、`festival-gifts`、`shop-kits`（[utils/publicCachePolicy.ts](../utils/publicCachePolicy.ts) 的路徑規則），會員的兌換不會清掉全站快取。
- 公開：`GET /api/kit-showcase/[token]`；`GET /api/shop/kit-promotions`（進行中的活動，走公開快取 `kit-promotions`，只回活動名稱、套件、盒數規則、有沒有設限量、期間與上架中的活動商品，不含站長名稱、祝福、送出份數與剩下幾盒）。
- 資料表 `DigitalKitGift`、`DigitalKitCampaign`、`DigitalKitSetting` 開啟 RLS 不建 policy（SQL：[prisma/sql/digital-kit-gifts.sql](../prisma/sql/digital-kit-gifts.sql)、[prisma/sql/digital-kit-campaigns.sql](../prisma/sql/digital-kit-campaigns.sql)、[prisma/sql/digital-kit-settings.sql](../prisma/sql/digital-kit-settings.sql)、販售欄位 [prisma/sql/digital-kit-sales.sql](../prisma/sql/digital-kit-sales.sql)，依序執行，可重複執行）。

## 畫面
- 3D 畫面：[composables/useKitScene.ts](../composables/useKitScene.ts)（Three.js，只在瀏覽器端建立，只負責呈現、回報點擊與拖放判斷，也負責畫零件縮圖、說明書圖與封繪用的模型圖）；工作台 [components/DigitalKit/Workshop.vue](../components/DigitalKit/Workshop.vue) 用 `Lazy` 前綴載入，Three.js 不進其他頁面的程式包；唯讀展示用 [components/DigitalKit/Viewer.vue](../components/DigitalKit/Viewer.vue)。禮物工作台頁與公開展示頁在 `onMounted` 打 API 的同時先 `import()` 這兩個元件，3D 程式跟資料平行下載。
- 3D 畫面只在有變化時重畫：呼吸發光、湯口閃爍、浮動箭頭與自動旋轉最多每秒 30 次，使用者停手 8 秒後呼吸停在最亮、有指標或鍵盤操作再恢復；使用者轉動鏡頭時照常每格重畫；畫面捲出視窗外（`IntersectionObserver`）就暫停。
- 看不見的點擊判定網格（湯口、湯口痕的加粗範圍）用 `visible: false` 的材質，不進繪製，Raycaster 照樣點得到；點擊只看物件本身與上層的 `visible`（`isShown`），不要改用材質判斷。
- 擺姿勢在 3D 畫面拖動時，關節只在場景裡即時套用，面板顯示的角度由 `onPoseDrag` 每一格畫面最多更新一次，放開才由 `onPoseChange` 寫進進度（觸發存檔）。
- 零件縮圖由 `drawPartThumbnails` 在瀏覽器閒置時分批畫（零件列看得到的先畫），一批畫完才把主畫面補畫一次。
- 動畫（零件掉落、剪湯口彈開、飛入安裝、安裝位置閃爍、公開展示頁自動旋轉、拍照閃光、拆禮盒）在 `prefers-reduced-motion: reduce` 時停用。
