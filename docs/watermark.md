# 圖片浮水印

## 設定（後台）
- 後台頁面 [pages/User/MyModel/Watermark.vue](../pages/User/MyModel/Watermark.vue)（頭像選單「浮水印設定」，限站長），左邊調樣式、右邊即時預覽（可換成本機圖片，不會上傳）。
- 設定存在資料表 `WatermarkSetting`，全站一筆（id 固定為 1），API 是 `GET`/`PUT /api/watermark-setting`，讀寫都第一行呼叫 `requireOwner`；欄位、預設值、數值範圍與驗證在 [utils/watermark.ts](../utils/watermark.ts)（`normalizeWatermarkSetting`、`validateWatermarkSetting`，有測試）。建表 SQL：[prisma/sql/watermark-setting.sql](../prisma/sql/watermark-setting.sql)。
- 內容二選一：文字（顏色、字型分無襯線/襯線/等寬三種、粗體），或 Logo 圖片（PNG/WebP/JPEG，選檔時用 `compressImg` 自動壓成 2MB 以內、長邊 2000px 以內的 WebP 並保留透明底，按儲存才上傳到 `images` bucket，檔名前綴 `watermark_logo`）。換掉或移除 Logo 時，儲存成功才刪舊檔；Logo 網址有列入 R2 廢圖清理的引用來源。
- 樣式：九宮格預設位置＋邊距，或平鋪重複＋間距（數量會超過上限時自動放大間距，仍然蓋滿整張圖）；大小、不透明度、旋轉。大小、邊距、間距都是相對圖片尺寸的比例，所以縮圖預覽和原圖的結果一致（`computeWatermarkLayout`）。
- 目前模式的內容沒填（沒文字或沒 Logo）時仍可儲存，但上傳表單的「加浮水印」不能勾（`isWatermarkReady`）。

## 上傳時逐張加浮水印
- 會上傳製作圖片、完成圖片、商品實拍照的表單，一律用共用元件 [components/Watermark/ImageList.vue](../components/Watermark/ImageList.vue)，搭配 [composables/useWatermarkImageList.ts](../composables/useWatermarkImageList.ts) 管理清單。目前用在完成資訊新增/編輯、新增模型、上架表單。
- 每張圖可以勾「加浮水印」（一律預設不勾），並選九宮格位置（沒選就用後台的預設位置；平鋪時不顯示位置）。勾選後縮圖直接顯示合成後的樣子。
- 浮水印在瀏覽器用 canvas 合成後才上傳（[utils/watermarkCanvas.ts](../utils/watermarkCanvas.ts)），R2 上只有加浮水印的版本，之後改設定不會影響已上傳的圖。文字會先畫成高解析度的透明圖，再跟 Logo 一樣等比縮放。
- 加了浮水印的檔名前綴會接上 `WATERMARK_FILE_MARK`（例如 `model_gallery_img_wm_modelId_...`），`isWatermarkedImage` 靠它判斷已加過、不能再加一次。
- 編輯時，沒加過浮水印的既有圖也能補加：由 `GET /api/S3/object` 取回 R2 原檔，合成後存成新檔並放回同一個位置。新檔一律用安全的新檔名，所以原檔名含空白、中文也能補加（`getR2ObjectKey`）。舊檔要等表單儲存成功才刪（`commit`），儲存失敗就刪掉這次上傳的新檔（`discard`）。舊版 Supabase 路徑的圖取不回原檔，不能補加。
- 補加後直接刪舊檔，沒有檢查描述或範本是否也引用了同一張圖；目前描述裡不會貼既有的完成圖，之後如果開始這樣用，要改成刪除前先比對引用，或交給 R2 廢圖清理處理。
- 送出流程：`upload` 依畫面順序逐張合成、上傳（不併發），回傳最終清單 `urls`、新上傳的 `uploaded`，以及被取代的 `replaced`；中途失敗會刪掉已上傳的新檔，清單不變，可以直接重試。同一張表單有多個清單時，用 `uploadWatermarkImageLists` 一起送出。

## 取回 R2 原檔的 API
- `GET /api/S3/object`（[server/api/S3/object.get.ts](../server/api/S3/object.get.ts)）限站長；bucket 走 `resolveR2BucketName` 白名單，檔名只接受單層、不含斜線與控制字元的 key（`isSafeR2ObjectKey`，取不到垃圾區 `trash/`），只回傳圖片並帶 `Cache-Control: private, no-store`；不是圖片或檔案太大時要先關掉 R2 回應串流再回錯，避免佔住連線池。
- 合成時不直接用公開網址，是因為跨網域的圖片畫進 canvas 後就無法匯出；Logo 合成時也走這支 API。畫面預覽只顯示、不匯出，所以直接用公開網址。

## 全站規則的例外
- 介面文字沿用「Logo」一詞（設定頁、提示文字），不改成中文；CLAUDE.md「介面文字不混英文」的例外，理由是「Logo」比中文譯名好懂。
- 設定頁的示意預覽圖是畫在 canvas 上的漸層，沒辦法套用 Tailwind class，所以在 [pages/User/MyModel/Watermark.vue](../pages/User/MyModel/Watermark.vue) 的 `createSampleImage` 寫死 hex 色碼；這是 CLAUDE.md「顏色只用 tailwind.config.ts 色階」的例外，不要沿用到其他元件。
