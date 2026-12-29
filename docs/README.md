# 功能文件索引

單一功能領域的細節規則，依主題拆在這裡，遇到對應功能就去讀對應檔案。CLAUDE.md 只放跨功能的通用原則，規則在哪個檔案的判斷標準見 [CLAUDE.md](../CLAUDE.md) 的「撰寫文件」準則。

- [profit-and-currency.md](profit-and-currency.md)：金額換算（`useExchange`）、購買成本（購買單價＋追加金額）、賣出手續費與賣出備註、毛利計算/顯示（`useProfit`）規則。
- [model-status.md](model-status.md)：模型狀態記在每筆購買資訊上的規則（狀態分類、件數計算、拆分購買紀錄、展示條件）。
- [model-status-scenarios.md](model-status-scenarios.md)：用假資料呈現各種狀態組合下統計區、頁籤、卡片、展示的預期顯示，對應測試 fixtures。
- [nested-data-sync.md](nested-data-sync.md)：`Model` 巢狀陣列（`purchase_infos`/`finish_infos` 等）異動後如何顯式同步回 store。
- [model-permissions.md](model-permissions.md)：模型新增/修改/刪除限定 owner 的權限規則。
- [favorites.md](favorites.md)：收藏功能（開放一般會員寫入的例外寫法、愛心元件、熱門排行的資料來源與項目格式、模型出清中緞帶、「大家都想買」商品排行）。
- [gallery-detail.md](gallery-detail.md)：展示頁資料來源（單筆公開 API）、模型資訊標籤與塗裝卡片、「探索更多」同類別/品牌/比例隨機清單規則，以及沒有完成照時的選購/詢問引導。
- [model-options.md](model-options.md)：品牌／比例／題材選項存資料表、後台設定頁（新增、改名連帶更新模型、使用中不能刪、排序）、系統保留選項、名稱檢查規則、模型表單快速新增與全站清單載入。
- [model-filter.md](model-filter.md)：模型品牌/類型/比例/題材篩選共用邏輯（`useModelFilter`），含篩選與排序同步到網址的參數規則。
- [finish-info-description.md](finish-info-description.md)：完成資訊「描述」欄位的富文本編輯（`RichTextEditor`/`RichTextViewer`）、HTML 清洗規則與描述插圖的 R2 清檔規則（`useDescriptionImageCleanup`）。
- [video.md](video.md)：模型/完成資訊/商品的 YouTube 影片（只存影片 ID、後台輸入元件、輪播與點擊才載入的播放器、商品影片沿用完成資訊、卡片影片標示）與站長加影片的步驟。
- [performance.md](performance.md)：效能規則（Prisma JOIN、查詢批次送出、精簡的全站模型清單、公開資料快取與寫入後清除、長列表分批顯示）與尚未實作的優化建議（連線池模式等）。
- [seo.md](seo.md)：SEO 規則（`usePageSeo` 標題/描述/分享預覽、canonical、詳細頁 404 狀態碼、sitemap 與 robots.txt、首頁網站名稱結構化資料與 h1）。
- [r2-cleanup.md](r2-cleanup.md)：R2 廢圖清理（後台掃描未被資料庫引用的圖片、保存上次掃描結果、1 天保護期、垃圾區 30 天後才能永久刪除、新增存圖片的欄位要加進引用來源）。
- [watermark.md](watermark.md)：圖片浮水印（後台多組樣式設定與預設規則、上傳表單逐張加浮水印並選用哪一組的共用元件、瀏覽器端合成、舊圖補加與清檔時機、取回 R2 原檔的 API）。
- [creators.md](creators.md)：作者頻道（頻道資料與代稱、社群連結檢查、完成作品作者的判斷順序與預設頻道、卡片與展示頁的作者顯示、展示頁的作者小卡、作者列表與頻道頁、後台頻道設定、頭像與橫幅上傳、API 權限與快取）。
- [site-settings.md](site-settings.md)：後台「網站設定」（網站名稱、通知信用的簡稱、頁首主標／重點文字／副標與 Logo、搜尋描述、分享預覽圖、分頁圖示、全站公告的開關／期間／連結／樣式與訪客關閉）、資料來源 `useSiteSettings`、圖片上傳與舊圖清除、API 權限與快取。
- [security.md](security.md)：資安規則（站長身分判斷、公開 API 不外流進價、資料表 RLS、第三方範本存放、安全標頭、註冊蜂蜜罐、收藏頻率限制）與待處理風險清單。
- [shop.md](shop.md)：自營購物已實作部分的規則（商品綁定未組裝購買紀錄、可買數量計算、商品 API 權限、商品頁/賣場管理、批次上架與批次編輯、外部平台（蝦皮）售價與前台比價、匯出蝦皮批次上架 Excel、賣場設定（常用上架訊息、各狀態商品狀況文字、蝦皮匯出設定、取貨與運費、收款帳號、聯絡資訊與儲存的蝦皮範本；收款帳號可存多組並切換使用中、銀行清單、帳號位數提醒與變更通知）、購物車與訂單（匯款付款、保留庫存、逾期取消、確認入帳改已賣出、退款還原、站長訂單管理、Gmail 通知信）、「聯絡賣家詢問」按鈕與帶入的聯絡訊息、登入說明與防詐聲明、商品頁「更多商品」分類推薦與骨架畫面、僅限面交商品的取貨說明、後台可關閉的取貨方式與可編輯的超商運費級距、7-11 賣貨便人工開賣場付款流程（開賣場期限自動取消、待付款筆數上限）、交貨便／店到店的已到店狀態與貨態查詢連結、買家訂單進度時間軸、從商品記錄賣出與賣出通路）。
- [coupon.md](coupon.md)：優惠券（優惠碼／會員專屬／自動套用三種發放方式、折抵金額／百分比／免運費、期間與次數、適用範圍、每單限用一張與預設最多折抵、下單即使用、確認入帳前取消退回、折抵依比例分攤到賣出價、下單時鎖券防超用、站長管理與發放通知、我的優惠券、前台宣傳、結帳與購物車的湊單提示、API 權限與頻率限制）。
- [add-on.md](add-on.md)：加購活動（活動商品搭配加購品與加購價、每件活動商品可加購件數、活動商品最低金額、多活動合計上限與最划算分配、不連鎖、與優惠券並用與運費基準、訂單快照與賣出價、商品頁加購區與加入購物車後的加購彈窗、加購品商品頁提示、商品卡片標籤、商店加購專區、購物車與結帳頁的加購推薦與解鎖進度、只用真實資料的稀缺提示、給買家看的加購規則文案、站長管理與 API 權限）。
- [deployment.md](deployment.md)：部署規則（Node 版本以 .nvmrc 為準、環境變數清單以 .env.example 為準、資料庫異動 SQL 的寫法與部署前執行與檢查同步、部署前檢查、部署後設定）。
- [plans/shop.md](plans/shop.md)：自營購物需求規劃中尚未實作的部分（現金面交、蝦皮 API 同步、綠界金流與物流、保持喚醒排程與訂單個資清除、營運成本、非技術面注意事項），已實作的規則見 shop.md。
- [plans/shop-user-stories.md](plans/shop-user-stories.md)：自營購物的使用者故事與上架、購物、訂單狀態、庫存、蝦皮同步流程圖。
- [plans/myship-batch-listing.md](plans/myship-batch-listing.md)：匯出賣貨便批次新增商品 Excel 的規劃（尚未實作）：賣貨便沒有 API 只能產生匯入檔、模型公仔店取禁運待確認、平台限制、比照蝦皮匯出的設計、需要站長提供的資料。
- [plans/cvs-logistics-api.md](plans/cvs-logistics-api.md)：超商物流 API 串接規劃（尚未實作）：綠界與 PayNow 的資格、費用、驗證方式比較（建議綠界）、電子地圖選店、建立寄件單、貨態回傳的設計、資料異動、資安重點、待決定事項與站長要處理的事。
