# 效能規則與優化建議

## 現行規則
- 資料庫在東京（Supabase `ap-northeast-1`），每次往返延遲高，效能的關鍵是減少資料庫往返次數，不是資料量。
- Prisma 開啟 `relationJoins`（[prisma/schema.prisma](../prisma/schema.prisma)），`include` 的關聯預設用 JOIN 一次查完；不要改回 `relationLoadStrategy: "query"`，也不要在迴圈裡逐筆查詢。
- [app.vue](../app.vue) 會載入全部模型列表（約 500KB）：首頁等需要它渲染的頁面走 SSR；渲染不需要它的頁面（目前是 `/shop` 底下）改在瀏覽器端載入（`fetchALlModels` 的 `server` 參數），不擋頁面渲染。新增大型頁面區塊時，先確認是否真的需要全部模型列表，能用頁面自己的 API 就不要依賴它。
- `DATABASE_URL` 設 `connection_limit=1`，同一時間只有一條資料庫連線，查詢會排隊；同一頁不要發出重複的查詢（同 key 的 `useFetchApi` 用 `dedupe: 'defer'`，見 CLAUDE.md「API 呼叫方式」），否則容易超過 10 秒的連線池等待時間而報 `P2024`。
- 同一頁需要多支 API 時用 `Promise.all` 平行抓取（例如商品頁同時抓明細與商品列表），不要依序等待。

## 優化建議（尚未實作）
- **Netlify Functions 區域**：到 Netlify 後台 Site configuration → Functions 確認 Region，能改就改成東京（`ap-northeast-1`），讓伺服器與資料庫同區，每次往返從約 150ms 以上降到幾毫秒，效果最大且不影響資料即時性；可能需要付費方案。
- **公開資料伺服器快取**：模型列表 `GET /api/myModels`、商品列表 `GET /api/shop/listings`、商品明細 `GET /api/shop/listings/[id]` 對所有訪客相同，可用 Nitro 的 `defineCachedEventHandler`（或 `routeRules` 的 `swr`）快取，過期時先回舊資料再背景更新。
  - 代價：站長上架/改價/下架後，買家端最多延遲一個快取週期才看到；站長後台走 `/api/myModels/admin` 與 `/api/shop/admin/*`，不受影響。
  - 時間建議 60 秒：流量小時 10 秒的快取在兩個訪客之間就過期，效果接近沒快取。
  - 限制：快取存在伺服器記憶體，Netlify 多個實例各自快取、閒置回收後失效；要跨實例共用需改用 Netlify Blobs 等外部儲存。
  - 若 Functions 區域已移到東京，快取效益會大幅降低，先觀察區域調整後的速度再決定。
  - 只能快取對所有人都相同的公開 API，不能快取含登入狀態的頁面 HTML 或需登入/站長的 API。
- **連線池額外往返**：`DATABASE_URL` 走 Supabase 交易模式連線池（`pgbouncer=true`），Prisma 每次查詢會多出 `BEGIN`/`DEALLOCATE ALL`/`COMMIT` 等往返；改用 session 模式或 Prisma Accelerate 可減少，但 serverless 下有連線數上限的風險，需評估後再調整。
- **縮小模型列表**：公開模型列表包含尺寸、完成資訊製作過程圖等列表頁用不到的欄位，可依頁面需求拆出精簡版 API，降低 SSR 頁面大小。
