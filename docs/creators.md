# 作者頻道

- 介面文字（前台與後台）一律稱「創作者」（例如主選單「創作者」、「創作者：A、B」、「關於創作者」），不要寫「作者」；程式命名沿用 `creator`／`author`。

## 資料
- 頻道存在資料表 `Creator`（建表與預設頻道 SQL：[prisma/sql/creators.sql](../prisma/sql/creators.sql)）：名稱、網址代稱 `slug`、頭像、封面橫幅、富文本簡介、社群連結（`links`，依平台存）、排序。全部是公開資料，不要加只給站長看的欄位。
- 目前只開放站長設置的一個頻道：後台只能編輯既有頻道，沒有新增／刪除。
- 欄位、長度上限、精簡資料轉換（`toCreatorSummary`）與作者判斷在 [utils/creator.ts](../utils/creator.ts)；會清洗簡介的輸入檢查（`parseCreatorInput`，前端送出前與 server 共用）與完整資料轉換（`toCreator`）在 [utils/creatorInput.ts](../utils/creatorInput.ts)，只給 server 與後台表單 import，卡片不要用（會帶進 sanitize-html）；都有測試。
- 代稱只接受小寫英數字與 `-`；社群連結一律 https，指定平台（Instagram、Facebook、YouTube、Threads）的網址要是該平台網域，「個人網站」接受任何 https 網址（`isValidCreatorLink`）。

## 完成作品的作者
- 作者記在每筆完成資訊（`ModelFinishInfo`）上：`creatorId`（頻道）或 `authorName`（沒有頻道的作者，例如委託上色，只顯示名稱、不能點）。
- 判斷順序（`resolveFinishInfoAuthor`）：有選頻道用頻道 → 有填名稱用名稱 → 都沒有用預設頻道（清單排序最前面的，`getDefaultCreator`）。選了頻道時 server 不存名稱（`parseFinishInfoAuthor`）。
- 作品卡片的作者跟封面照一樣取第一筆完成作品（`getModelCoverAuthor`），放在某個頻道自己的區塊裡（頻道頁、作者小卡）時傳 `hide-author-creator-id`，封面作者就是該頻道的卡片不重複顯示作者；展示頁標題下列出所有作者（`getModelAuthors`，去掉重複），作者不只一位時各塗裝卡片也標出自己的作者。
- 頻道的作品：有完成照、且作者是該頻道的完成作品至少一筆（`isCreatorModel`），從全站公開模型清單篩出、最新完成在前（`getCreatorWorks`），不另外打 API。
- 完成資訊表單的作者欄位用 [components/ModelDetial/FinishInfo/AuthorField.vue](../components/ModelDetial/FinishInfo/AuthorField.vue)（選頻道，或選「其他作者」填名稱）。

## 前台
- 一律透過 [composables/useCreators.ts](../composables/useCreators.ts) 取得頻道清單與作品的作者（固定 key、共用請求，抓不到時不顯示作者、不跳通知），不要寫死作者名稱。
- 展示頁在所有塗裝下方、「探索更多」上方放作者小卡 [components/Creator/AuthorCard.vue](../components/Creator/AuthorCard.vue)：每位有頻道的作者各一張（依塗裝順序），顯示頭像、名稱、作品數、簡介摘要（`getCreatorBioExcerpt`）、社群連結，以及該作者其他作品最新幾件（排除正在看的這件，用迷你卡片一列排滿：手機 4、平板 5、桌機 6 件；超過 4 件就顯示「看全部」）；簡介與連結跟頻道頁共用 `usePublicCreator` 的同一個 key。
- 社群連結用 [components/CreatorLinks.vue](../components/CreatorLinks.vue)（頻道頁與作者小卡共用）。
- 展示頁、商品頁的頁面標題與分享文字是「名稱 by A、B」，超過兩位寫「名稱 by A 等 3 位」（`withAuthorNames`），頁面描述則列出全部作者：展示頁取模型所有作者；商品頁只取購買紀錄對應、有完成照的完成作品作者（`getListingAuthors`，[utils/shopListing.ts](../utils/shopListing.ts)），沒對應時不帶創作者，避免未組裝的商品掛上作者。
- 顯示「作者：A、B」用 [components/AuthorLinks.vue](../components/AuthorLinks.vue)（有頻道的名稱連到頻道頁）；頭像用 [components/CreatorAvatar.vue](../components/CreatorAvatar.vue)（沒上傳時顯示名稱第一個字），橫幅用 [components/CreatorBanner.vue](../components/CreatorBanner.vue)（16:5，沒上傳時漸層底）。
- 作者列表 [pages/creator/index.vue](../pages/creator/index.vue)（主選單「創作者」）、頻道頁 [pages/creator/[slug].vue](../pages/creator/[slug].vue)（找不到時 SSR 回 404，名稱旁有分享按鈕，規則見 [seo.md](seo.md)）；兩頁都列入 sitemap。
- 資料庫存的圖片網址是 R2 上傳端點，顯示一律經 `useCreators` 的 `creatorImageSrc` 轉成公開網址。

## 後台
- 頁面 [pages/User/MyModel/Creators.vue](../pages/User/MyModel/Creators.vue)（後台選單「網站」分組的「頻道設定」），編輯彈窗 [components/Creator/EditModal.vue](../components/Creator/EditModal.vue)：打開時讀最新資料；選的圖片按儲存才上傳，儲存失敗刪掉剛上傳的圖。
- 簡介用 `RichTextEditor` 但關閉插圖（不產生要清理的描述插圖），前後端都經 `sanitizeDescriptionHtml` 清洗。
- 圖片欄位用共用元件 [components/ImageUploadField.vue](../components/ImageUploadField.vue)（與網站設定共用）。

## API 與圖片
- `GET /api/creators`（清單）、`GET /api/creators/slug/[slug]`（單一頻道）公開，走公開快取；代稱格式不對直接回 404，不查資料庫。
- `PUT /api/creators/[id]` 限站長：代稱重複回 409；成功後清掉全部公開快取（頻道名稱出現在所有作品卡片、改代稱後舊網址的快取也要清，見 [utils/publicCachePolicy.ts](../utils/publicCachePolicy.ts)）。
- `POST /api/creators/image`（限站長）上傳頭像（裁成 400×400）或橫幅（裁成 1600×500），檢查與轉檔沿用 [server/utils/managedImage.ts](../server/utils/managedImage.ts)，檔名 `creator_<用途>_...` 由 server 產生；儲存時網址必須是本站 R2、頻道前綴的單層檔名。換掉的舊圖在儲存成功後由 server 刪除；`DELETE /api/creators/image`（限站長）只清儲存失敗而沒用到的圖，任何頻道正在用的圖不刪。
- 完成資訊寫入時選的頻道必須存在（`assertCreatorExists`），否則回 400。
- 頭像、橫幅、簡介都列入 R2 廢圖清理的引用來源（[r2-cleanup.md](r2-cleanup.md)）。
