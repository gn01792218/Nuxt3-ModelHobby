# 功能文件索引

單一功能領域的細節規則，依主題拆在這裡，遇到對應功能就去讀對應檔案。CLAUDE.md 只放跨功能的通用原則，規則在哪個檔案的判斷標準見 [CLAUDE.md](../CLAUDE.md) 的「撰寫文件」準則。

- [profit-and-currency.md](profit-and-currency.md)：金額換算（`useExchange`）與毛利計算/顯示（`useProfit`）規則。
- [model-status.md](model-status.md)：模型狀態記在每筆購買資訊上的規則（狀態分類、件數計算、拆分購買紀錄、展示條件）。
- [model-status-scenarios.md](model-status-scenarios.md)：用假資料呈現各種狀態組合下統計區、頁籤、卡片、展示的預期顯示，對應測試 fixtures。
- [nested-data-sync.md](nested-data-sync.md)：`Model` 巢狀陣列（`purchase_infos`/`finish_infos` 等）異動後如何顯式同步回 store。
- [model-permissions.md](model-permissions.md)：模型新增/修改/刪除限定 owner 的權限規則。
- [favorites.md](favorites.md)：收藏功能（唯一開放一般會員寫入的例外、愛心元件、排行榜資料來源）。
- [gallery-detail.md](gallery-detail.md)：展示頁資料來源與「探索更多」同類別/品牌/比例隨機清單規則。
- [model-filter.md](model-filter.md)：模型品牌/類型/比例/題材篩選共用邏輯（`useModelFilter`）。
- [finish-info-description.md](finish-info-description.md)：完成資訊「描述」欄位的富文本編輯（`RichTextEditor`/`RichTextViewer`）與 HTML 清洗規則。
- [plans/shop.md](plans/shop.md)：自營購物需求規劃（銀行轉帳/面交現金、7-11/全家運費級距、購物車、蝦皮同步、退款還原庫存、Gmail 通知信、0 成本評估），尚未實作。
- [plans/shop-user-stories.md](plans/shop-user-stories.md)：自營購物的使用者故事與上架、購物、訂單狀態、庫存、蝦皮同步流程圖。
