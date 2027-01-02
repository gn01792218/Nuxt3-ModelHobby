# 洞洞樂

懷舊紙盒戳戳樂：全站共用一盤，會員用「消費換來的次數」戳洞，戳中優惠券、數位套件、實體獎品或銘謝惠顧。站長決定要不要開放，開放前可以試玩。

## 資料
- 開關與滿額條件存在網站設定那一筆（`SiteSetting.pokeGameEnabled`、`pokeSpendPerChance`），屬於公開設定（主選單入口 SSR 就要知道）；只能從洞洞樂後台的設定 API 改，網站設定表單不帶這兩欄（`SiteSettingsInput`）。
- `PokeBoard`：一盤（站長名稱 `name` 只給站長、前台標題 `title`、說明、海報圖、洞數、每人上限 `perUserLimit`、狀態準備中／開放中／已結束）。
- `PokePrize`：獎項（等級、種類、名稱、券或套件、份數；實體獎品另有兌換期限 `redeemBy` 與兌換說明 `redeemNote`；旗標 `isGrand` 大獎、`isBoost` 開盤後加碼、`isLastHole` 最後一洞獎）；洞數減去一般獎品總份數就是銘謝惠顧（`countPokeMissHoles`）。
- `PokeHole`：開盤時產生（最後一洞獎發出時另外建一個 `POKE_LAST_HOLE_POSITION` 的虛擬洞，不在盤面上、不算進已戳洞數與每人上限），每洞記住裡面是哪個獎（沒有就是銘謝惠顧）、誰戳的、中獎處理狀態（`POKE_WIN_STATUSES`）、實體獎品附在哪筆訂單（`orderId`）。
- `PokeChance`／`PokeChanceLog`：每位會員的剩餘次數與異動紀錄（訂單送、退款收回、戳洞、站長發）；同一筆訂單同一種原因只記一次（唯一鍵）。
- 型別在 [types/pokeGame.ts](../types/pokeGame.ts)，規則在 [utils/pokeGame.ts](../utils/pokeGame.ts)（前端與 server 共用，有測試），server 流程在 [server/utils/pokeGame.ts](../server/utils/pokeGame.ts)。建表 SQL：[prisma/sql/poke-game.sql](../prisma/sql/poke-game.sql)（部署前執行）。

## 次數
- 確認入帳時送：商品金額扣掉優惠（不含運費，`getOrderPokeAmount`）每滿 `pokeSpendPerChance` 元送 1 次；功能沒開放或沒設定滿額條件就不送。
- 退款時收回同一筆訂單送的次數，已經用掉的讓餘額變負數，之後送的先抵扣；已經戳中的獎品不自動收回。
- 次數不會過期、不分盤，一直累積。
- 站長打開金錢加購時，結帳可以付錢加購次數，回饋同額購物金，規則見 [store-credit.md](store-credit.md)。
- 站長可以在會員管理勾選會員手動發次數（[components/Member/GrantPokeModal.vue](../components/Member/GrantPokeModal.vue)），只發給 Email 已驗證的帳號。
- 確認入帳通知信寫上這筆送了幾次與洞洞樂網址（`buildOrderMail` 的 `pokeChances`；數位套件訂單不寄確認入帳信，不提）。
- 結帳頁與買家訂單頁用 [components/Poke/OrderChanceHint.vue](../components/Poke/OrderChanceHint.vue) 提示這筆會送幾次、再買多少多一次（`describeOrderPokeChances`）；頭像選單的洞洞樂連結顯示剩餘次數（會員摘要的 `pokeChances`，負數顯示 0）。

## 盤面
- 洞數 `POKE_HOLE_MIN`～`POKE_HOLE_MAX`，獎項最多 `POKE_PRIZES_MAX` 個，份數合計不能超過洞數（`parsePokeBoardInput`）。
- 準備中：全部都能改、可以刪除。開盤後洞裡的內容已固定，只能改名稱、標題、說明、海報、每人上限、實體獎品的兌換期限與說明（`parsePokeBoardOpenEditableInput` 的 `prizeRedeems`），以及還沒送出的最後一洞獎（`lastPrize`，沒送代表不改、null 代表拿掉）。
- 獎項欄位是共用元件 [components/Poke/PrizeFields.vue](../components/Poke/PrizeFields.vue)＋表單轉換 [utils/pokePrizeForm.ts](../utils/pokePrizeForm.ts)（編輯盤面、最後一洞獎、加碼共用）。

## 大獎、最後一洞獎與加碼
- 大獎：每個獎項可勾 `isGrand`（新盤預設勾頭獎）；前台獎品表標「大獎」，頭獎爆炸貼紙用第一個大獎。主選單紅點要快戳完而且大獎還在才亮（`isPokeNavDotOn`，沒勾任何大獎時看任何獎品），避免把人叫回來只剩小獎。
- 最後一洞獎：每盤選填一個，不排進洞裡；戳開最後一洞、這一盤因此結束的那次戳洞，在同一個交易裡另外發給戳的人（發獎、實體獎品隨訂單寄出都跟一般中獎一樣），開獎籤多一張。站長手動結束的盤不發；換掉最後一洞獎與發獎用同一把鎖依序進行。
- 加碼：開放中的盤可以加碼一個新獎項（最多 `POKE_BOOSTS_MAX` 次，[components/Poke/BoostModal.vue](../components/Poke/BoostModal.vue)），server 在交易裡鎖住還沒戳開的銘謝惠顧洞，用 crypto 亂數挑洞放進去（站長也不知道在哪），數量不能超過剩下的銘謝惠顧洞數（`countPokeUnopenedMisses`）；同時有人戳到被挑中的洞會等加碼完成，戳開就拿到加碼的獎。加碼不能收回。前台獎品表標「加碼！」、跑馬燈最前面宣傳還沒被戳完的加碼獎。
- 後台提醒：開放中的盤有勾大獎、而且大獎全被戳走時（`arePokeGrandPrizesGone`），盤面列表提醒加碼或結束這一盤。
- 開盤：同時只能有一盤開放中；用 `crypto` 亂數洗牌把獎品排進洞裡（`buildPokeLayout`）。開盤前檢查獎品現在能不能自動發（券狀態、套件限量夠不夠），有問題先提醒站長，仍可開盤。
- 最後一洞戳完自動結束；站長也可以手動結束。已經有人戳過的盤不能刪除，保留中獎紀錄。
- 前台顯示開放中的那一盤，沒有的話顯示最近結束的一盤；都沒有或功能沒開放時頁面回 404。
- 海報圖可以換（`POKE_POSTER_SPEC` 壓成 webp，檔名前綴 `POKE_POSTER_FILE_PREFIX`，R2 廢圖掃描已納入引用來源），顯示在紙盒上方當橫幅；沒上傳時只有標題貼紙。

## 戳洞
- 條件依序檢查（`getPokeBlocker`）：Email 已驗證 → 這盤還沒到每人上限 → 餘額不是負數 → 還有次數；前台先用同一個函式顯示原因，server 在交易裡再檢查一次。
- 整個流程在一個交易裡（`pokeHole`）：先鎖「這位會員」讓同一人的戳洞依序進行，條件式更新搶下這個洞（同時有人戳同一洞只有一個成功，失敗回 409，前端重新讀盤面），扣一次、發獎。
- 發獎：優惠券發成會員專屬券（`CouponGrant`，下次結帳就能用），數位套件送成一般的 `DigitalKitGift`（鎖限量，祝福訊息寫明來自哪一盤），實體獎品記成等下一筆訂單（見「實體獎品」）；券或套件發不出去時記成「待處理」，不讓這次戳洞失敗，由站長另外補償。
- 結果用 [components/Poke/RevealModal.vue](../components/Poke/RevealModal.vue) 顯示：優惠券與實體獎品的主要按鈕帶去商店，套件帶去拆禮物；我的禮物頁底部列出戳中的獎品與處理狀態（[components/Poke/MyWinList.vue](../components/Poke/MyWinList.vue)，實體獎品附期限、說明、訂單連結）。

## 實體獎品
- 戳中後狀態是「等下一筆訂單」，下單（[server/utils/order.ts](../server/utils/order.ts) 的 `createOrder`）時把這位買家所有還在期限內、沒附上訂單的實體獎品附到這筆訂單（`attachPendingPokePrizes`）；數位套件訂單走另一套流程，不附。
- 訂單出貨、面交完成或標記完成：附上的獎品一起標成已寄出（`shipOrderPokePrizes`）。
- 買家自己取消或匯款逾期未付款自動取消：附上的獎品作廢（取消確認視窗會先警告）；站長取消、退款或賣貨便因站長沒開賣場逾時取消：還沒寄出的退回等下一筆訂單，兌換期限照舊（`releaseOrderPokePrizes`）。獎品只能靠戳洞拿到、次數在入帳時才送，棄單不能刷獎品。
- 兌換期限存成期限隔天 00:00（跟優惠券期限同一套，`toCouponPeriod`），顯示最後一天（`formatPokeRedeemDate`）；過期不改資料，顯示時算成「已過兌換期限」（`getPokeWinDisplayStatus`），下單也不再附上。
- 促購提醒：戳中時寄通知信（`buildPokePrizeMail`，附期限、說明、商店與我的禮物連結）；頭像選單「我的禮物」下方顯示待寄數量、商店與購物車頂部顯示 [components/Poke/PendingPrizeBanner.vue](../components/Poke/PendingPrizeBanner.vue)（都讀會員摘要的 `pokePendingPrizes`，[composables/usePokeNotice.ts](../composables/usePokeNotice.ts)，下單後先清掉）。
- 結帳頁、買家訂單頁、站長訂單管理用 [components/Poke/OrderPrizeList.vue](../components/Poke/OrderPrizeList.vue) 列出這筆附上的獎品（標題依訂單狀態 `describeOrderPokePrizes`）；站長訂單卡片還沒寄出時另外標「附洞洞樂獎品」。

## 後台
- 頁面 [pages/User/MyModel/PokeGame.vue](../pages/User/MyModel/PokeGame.vue)（後台選單「會員」分組）：開關、滿額條件、金錢加購、盤面列表（試玩、中獎名單、編輯、開盤、結束、刪除）。
- 試玩（[components/Poke/TestPlayModal.vue](../components/Poke/TestPlayModal.vue)）完全在瀏覽器裡用同一套洗牌模擬，不打 API、不發獎、不影響正式盤，準備中的盤也能玩。
- 中獎名單（[components/Poke/WinsModal.vue](../components/Poke/WinsModal.vue)）列出戳中的會員暱稱與 Email、附在哪筆訂單、兌換期限；實體獎品平常隨訂單出貨自動標成已寄出，另外寄出時才手動標記（`canResolvePokeWin`），自動發獎失敗的標記已處理；列表上顯示待處理（只算發獎失敗）筆數。
- 主選單的「洞洞樂」與頭像選單的入口只在開放時出現（[composables/useSiteNav.ts](../composables/useSiteNav.ts)）；宣傳用全站公告。
- 開放中的盤剩不到 `POKE_ALMOST_DONE_RATIO` 的洞而且大獎還在時，主選單的「洞洞樂」對所有訪客亮紅點（`isPokeNavDotOn`）：頁首在瀏覽器端讀 `GET /api/poke/status`（CDN 快取，每戳一洞清除），換頁最多每 5 分鐘重讀一次，洞洞樂頁讀到盤面時直接更新（[composables/usePokeNavDot.ts](../composables/usePokeNavDot.ts)）。

## 即時更新
- 盤面變動（戳洞、開盤、結束、改文字、開關功能）時 server 先清公開盤面快取，再透過 Supabase Realtime 的 Broadcast 在公開頻道 `POKE_REALTIME_TOPIC` 發通知（[server/utils/pokeRealtime.ts](../server/utils/pokeRealtime.ts)，用公開的 anon key，失敗只記 log）。
- 洞洞樂頁訂閱頻道（[composables/usePokeRealtime.ts](../composables/usePokeRealtime.ts)），收到通知隨機延遲 `POKE_REFRESH_JITTER_MS` 內重讀 `GET /api/poke`，兩次重讀至少間隔 `POKE_REFRESH_MIN_INTERVAL_MS`；分頁在背景時斷線，切回來馬上重讀；頁面在前景時每 `POKE_FALLBACK_REFRESH_MS` 保底重讀一次；讀到同一盤比畫面上還少的已戳洞數時不採用。
- 通知不帶任何內容、前端也不採用內容：公開頻道任何人都能發，假通知最多只會讓大家多重讀幾次。
- 點到剛被別人戳走的洞仍由 server 回 409 保底（見「戳洞」）。

## 畫面
- 盤面元件 [components/Poke/Board.vue](../components/Poke/Board.vue) 仿柑仔店戳戳樂紙盒：花邊外框、粉紅標題貼紙與頭獎爆炸貼紙、獎品表（剩餘份數）、「最近開出」跑馬燈（`recentWins`，只有獎項、不含誰戳的）、方格紙（每格彩虹底＋原創小圖案 [components/Poke/Motif.vue](../components/Poke/Motif.vue)＋左上角編號，格線交叉處菱形亮點，表面一道膠膜反光）；戳開的格子撕出破洞，露出瓦楞紙格與小籤。不使用任何現成卡通角色。
- 欄數依洞數與螢幕寬度挑最後一排最滿的排法（`getPokeGridColumns`），盤面最寬 `max-w-3xl`；格子圖案依位置決定，SSR 與瀏覽器端一致。
- 音效（[composables/usePokeSound.ts](../composables/usePokeSound.ts)）：點洞的破紙聲、中獎叮咚、銘謝惠顧低音，用 Web Audio 現場合成、不下載音檔；預設開啟，盤面上的喇叭按鈕（[components/Poke/SoundToggle.vue](../components/Poke/SoundToggle.vue)）可關閉並記在瀏覽器；正式頁與試玩都有。
- 戳洞的搖晃、破紙、中獎光圈動畫在 `prefers-reduced-motion: reduce` 時停用。

## API 與資安
- 站長：`/api/admin/poke/**`（設定、選項、發次數、海報、盤面增改刪、開盤、加碼、結束、中獎名單、標記處理），第一行 `requireOwner`、`no-store`；改設定會清網站設定的公開快取與 CDN。
- 公開：`GET /api/poke` 只回已戳開的洞（位置與開出什麼）與剩餘獎品數，不回還沒戳的洞的內容、誰戳的、站長名稱；所有訪客相同，走 `POKE_BOARD_CACHE_MAX_AGE_MS` 的短時間公開快取（`POKE_BOARD_CACHE_KEY`），盤面變動時清除；`GET /api/poke/status` 只回是否快戳完，走 CDN 快取（tag 同快取 key）。
- 會員：`/api/me/poke`（狀態）、`/api/me/poke/holes`（戳洞）、`/api/me/poke/wins`（我的中獎），userId 只取自 token、`private, no-store`；戳洞有頻率限制（`enforcePokeRateLimit`）。待寄獎品併在 `/api/me/summary`、結帳頁的 `/api/shop/checkout-data`，訂單附上的獎品併在買家訂單明細與站長訂單管理，都只查本人或由站長查看。
- 公開盤面的獎品表帶實體獎品的兌換期限與說明（站長寫給會員看的），不帶得主資料。
