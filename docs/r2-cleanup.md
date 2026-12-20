# R2 圖片清理

- 後台頁面 [pages/User/MyModel/ImageCleanup.vue](../pages/User/MyModel/ImageCleanup.vue)（頭像選單「圖片清理」，限站長），手動按掃描（進頁面不自動掃描），不做排程自動刪除。
- API 在 `/api/admin/r2-cleanup`（掃描 `GET`、移到垃圾區 `POST trash`、還原 `POST restore`、永久刪除 `POST purge`），第一行呼叫 `requireOwner`；實作在 [server/utils/r2Cleanup.ts](../server/utils/r2Cleanup.ts)，判斷規則是 [utils/r2Cleanup.ts](../utils/r2Cleanup.ts) 的純函式（有測試）。

## 判斷廢圖
- 比對兩個 bucket（`StorageBucket`）的所有檔案，資料庫沒引用、上傳超過 1 天（`R2_ORPHAN_GRACE_MS`）才列為疑似廢圖；1 天內的只顯示數量，避免刪到表單開著還沒存檔的圖。
- 引用來源在 `loadReferenceMatcher`：模型 `main_img`／`panting_guide`／`imgs`、完成資訊 `process_imgs`／`gallery`／`description`、商品 `imgs`／`description`、常用上架訊息、商品狀況文字、浮水印 Logo（`Watermark.logoUrl`）。新增會存 R2 圖片的欄位（含會內嵌圖片的文字欄位）時一定要加進來，否則會被當成廢圖。
- 比對用 `createReferenceMatcher`，只看檔名（前台組網址也只取最後一段），不分 bucket、只要任一欄位出現就保留；寧可多留不可誤刪。

## 垃圾區與刪除
- 勾選的廢圖先複製到同 bucket 的 `trash/` 前綴再刪原檔（`R2_TRASH_PREFIX`），網站上就讀不到；放滿 30 天（`R2_TRASH_RETENTION_MS`，以垃圾區檔案的 `lastModified` 計算）才能永久刪除，在那之前可還原回原檔名。
- server 不信任前端清單：移到垃圾區時重新掃描，只處理仍判定為廢圖的檔案；永久刪除只刪 server 判斷已到期的檔案。
- 前端分批送出，每批上限 `R2_CLEANUP_BATCH_LIMIT`，避免 serverless 函式逾時；清單用 `parseR2CleanupItems` 驗證（bucket 白名單、筆數上限、不可重複、key 是否在垃圾區）。
- R2 bucket 是公開的，垃圾區檔案在 30 天內仍可用 `trash/檔名` 的網址讀到（檔名含 UUID，難以猜測）。
