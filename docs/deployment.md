# 部署規則

正式站部署在 Netlify（`netlify` preset），資料庫與登入用 Supabase，圖片存 Cloudflare R2。

## Node 版本
- 本機與 Netlify 一律用 [.nvmrc](../.nvmrc) 指定的版本（Netlify 會自動讀取）；`package.json` 的 `engines` 限制大版本，yarn 安裝時版本不符會直接報錯。不同版本的日期、數字格式化輸出可能不同，版本不一致會讓本機通過的測試在部署時失敗。
- 本機用 nvm 切換：`nvm install <.nvmrc 的版本>` 後 `nvm use <同一版本>`（nvm-windows 不會自動讀 `.nvmrc`，要手動指定）。
- 升級 Node 時改 `.nvmrc` 與 `engines`，本機切到新版跑過 `npm run test` 再 push；不要在 Netlify 後台另設 `NODE_VERSION`，避免兩邊各自為政。

## 環境變數
- 變數清單與說明以 [.env.example](../.env.example) 為準；新增環境變數時同步加進 `.env.example`（只寫名稱與說明，不寫值）。
- 本機放 `.env`（不 commit），正式站設在 Netlify 的 Site settings → Environment variables；改完要重新部署才會生效。
- 金鑰、連線字串、站長 email、Gmail 應用程式密碼只放 server 端 `runtimeConfig`，不准放進 `runtimeConfig.public`（規則見 [security.md](security.md)）。
- `GMAIL_USER`／`GMAIL_APP_PASSWORD` 是訂單通知信的寄件帳號，建議另開專用 Gmail；密碼是開啟兩步驟驗證後在 https://myaccount.google.com/apppasswords 產生的應用程式密碼。沒設定時不寄信，訂單照常運作（見 [shop.md](shop.md)）。

## 資料庫異動
- `prisma/schema.prisma` 有新增資料表或欄位時，同時寫一份 [prisma/sql/](../prisma/sql/) 底下的 SQL：開頭註解寫用途，盡量可重複執行（`IF NOT EXISTS`），新資料表加 `ENABLE ROW LEVEL SECURITY`。
- 刪除資料表或欄位（含搬移資料後刪舊表）拆成另一支 SQL，在新版程式**部署完成後**才執行，檔頭註明執行時機：部署期間舊程式仍在線上，先刪會讓它的 API 失敗；範例：[prisma/sql/shop-payment-info-drop.sql](../prisma/sql/shop-payment-info-drop.sql)。
- 新增資料表、欄位的 SQL 在部署新版程式**之前**先在正式資料庫執行（程式比資料表先上線會讓相關 API 失敗）：在 Supabase SQL Editor 貼上執行，或用直連網址執行 `npx prisma db execute --file prisma/sql/<檔名>.sql --url <DIRECT_URL>`。
- 執行後（有部署後才執行的刪除 SQL 時，等它也執行完）用 `npx prisma migrate diff --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --script` 確認輸出是空的 migration（資料庫與 schema 一致），並確認新資料表的 RLS 已開啟；漏開時執行 [prisma/sql/enable-rls-all-tables.sql](../prisma/sql/enable-rls-all-tables.sql)。
- 推 schema 或執行 DDL 一律用直連（`DIRECT_URL`），不要用連線池網址（`pgbouncer=true`）。
- 本機 `.env` 若指向正式資料庫，任何寫入資料庫的指令都會直接影響正式站，執行前先確認連線對象。

## 部署前檢查
- `npm run test` 全部通過。
- 本次有新的 `prisma/sql/*.sql` 時，已在正式資料庫執行並確認同步（見上一節）。
- 新增的環境變數已設在 Netlify。
- `nuxt.config.ts` 的 `compatibilityDate` 不要改回 `2024-05-07` 以前，否則公開快取會失效（見 [performance.md](performance.md)）。

## 部署後設定
- 本次有標明「部署完成後執行」的 SQL 時，確認新版正常運作後再執行。
- 自營購物：到「上架管理 → 上架基礎設置 → 收款帳號」新增至少一組帳號並設為使用中才會開放結帳（見 [shop.md](shop.md)）。
