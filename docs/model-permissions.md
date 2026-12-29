# 權限：模型的新增/修改/刪除限定 owner

- 只有 `.env` 的 `OWNER_EMAIL`（對應 server 端的 `runtimeConfig.ownerEmail`，前端不可見）指定的帳號能新增/修改/刪除 `Model` 與其巢狀資料（`PurchaseInfo`、`ModelFinishInfo`、`ModelSize`）以及上傳/刪除模型圖片，其他登入者與訪客一律唯讀。
- 新增任何模型相關的 POST/PUT/DELETE server API 時，第一行呼叫 [server/utils/requireOwner.ts](../server/utils/requireOwner.ts) 的 `requireOwner`，非 owner 會丟出 403；不要只靠前端擋，API 端一定要驗證，否則有人直接呼叫 API 就能繞過。
- 前端「我的模型」頁面（路徑含 `MyModel`）比照 [middleware/auth.global.ts](../middleware/auth.global.ts)：未登入先導到登入頁（登入後經 `getLoginRoute` 跳回原頁，例如站長通知信的訂單連結），已登入但非 owner 導回首頁。
- 頁首導覽（[composables/useSiteNav.ts](../composables/useSiteNav.ts)）用 `Authority.SUPER`（[types/Auth.ts](../types/Auth.ts)）標記僅 owner 可見的項目、`Authority.MEMBER` 標記登入後才顯示的項目。
- 一般登入者也能寫入的例外只有收藏（見 [docs/favorites.md](favorites.md)）與下單／買家訂單動作（見 [docs/shop.md](shop.md)「購物車與訂單」）。
- 作品顯示的「作者」是完成資訊上的作者頻道或作者名稱，不是新增模型的帳號；規則見 [creators.md](creators.md)。作者頻道的寫入同樣限 owner。
