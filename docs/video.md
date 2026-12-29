# 影片（YouTube 內嵌）

影片一律放 YouTube，本站只存影片 ID 並內嵌播放，不把影片檔上傳到 R2。

## 資料
- 模型（`MyModel`）、完成資訊（`ModelFinishInfo`）、上架商品（`Listing`）各有 `videos` 欄位（YouTube 影片 ID 陣列），欄位定義在 [prisma/schema.prisma](../prisma/schema.prisma)。
- 只存 11 碼影片 ID，不存網址或 iframe 語法；解析、驗證、縮圖與播放網址都用 [utils/youtube.ts](../utils/youtube.ts)，每筆最多 `MAX_VIDEOS` 支。
- 寫入 API 的白名單：模型用 [utils/modelInput.ts](../utils/modelInput.ts) 的 `parseMyModelInput`（格式不對回 400），完成資訊與商品用 `toYouTubeVideoIds`（過濾掉不合法的值）。
- 影片是公開內容，公開 API 會帶出 `videos`（`publicModelListSelect`、`publicFinishInfoSelect`、`listingInclude`）。

## 後台輸入
- 表單用共用元件 [components/VideoLinksInput.vue](../components/VideoLinksInput.vue)（`v-model` 綁影片 ID 陣列）：貼網址或 ID 加入，可調整順序、刪除。
- 掛在模型基本資料（[components/ModelDetial/BaseInfoModal.vue](../components/ModelDetial/BaseInfoModal.vue)）、完成資訊新增/修改、上架商品表單（[components/Shop/ListingFormModal.vue](../components/Shop/ListingFormModal.vue)）。
- 送出整份商品表單的地方（例如快速上下架的 `toListingForm`）要帶上 `videos`，沒帶會被存成空陣列。

## 前台顯示
- 輪播 [components/Swiper/Thumbs.vue](../components/Swiper/Thumbs.vue) 用 `videos` 傳影片，排在圖片前面（有影片時第一張就是影片，跟蝦皮一樣）；影片不進放大檢視（放大檢視的張數要扣掉影片張數對應），換到別張時停止播放。
- 播放用 [components/YouTubeFacade.vue](../components/YouTubeFacade.vue)：先顯示縮圖，點了才載入 `youtube.com/embed` 播放器（`youtube-nocookie.com` 帶不到訪客的 YouTube 登入狀態，常被「確認你不是機器人」擋住無法播放），播放時右上角附「在 YouTube 觀看」備援連結；不要直接放 YouTube iframe。CSP 的 `frame-src` 只允許 `www.youtube.com`（[nuxt.config.ts](../nuxt.config.ts)），換播放網域時要一起改。
- 展示頁：模型本身的影片放在塗裝區塊上方的「影片」區，完成資訊的影片放在各自塗裝的輪播裡。
- 商品頁：商品自己的影片優先，沒有時用購買紀錄對應的完成資訊影片（[utils/shopListing.ts](../utils/shopListing.ts) 的 `getListingVideos`，規則同 `getListingImages`）。
- 卡片：模型卡（`hasModelVideo`，模型或任一完成資訊有影片）與商品卡（`getListingVideos`）在圖片右下角顯示 [components/VideoBadge.vue](../components/VideoBadge.vue)。

## 站長操作步驟
1. 影片上傳到 YouTube，瀏覽權限設「公開」或「不公開」（不要設「私人」）。
2. 複製該支影片的網址（網址列或「分享」按鈕都可以），例如：
   - `https://www.youtube.com/watch?v=xxxxxxxxxxx`
   - `https://youtu.be/xxxxxxxxxxx?si=…`
   - `https://www.youtube.com/shorts/xxxxxxxxxxx`
   - 頻道首頁或播放清單的網址不行，要點進影片再複製。
3. 到後台模型「修改」、完成資訊或商品編輯表單，在「YouTube 影片」欄位貼上網址，按「加入」後儲存。
