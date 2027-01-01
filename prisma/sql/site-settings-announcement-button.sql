-- 全站公告右側按鈕的文字（SiteSetting.announcementButtonText，空字串顯示「前往」），部署新版程式前在 Supabase SQL Editor 執行一次；可重複執行
-- 新版程式讀網站設定會查這個欄位，一定要先執行再部署；只新增欄位，舊程式不受影響；執行後 `npx prisma migrate diff`（見 docs/deployment.md）應輸出空的 migration
ALTER TABLE "SiteSetting" ADD COLUMN IF NOT EXISTS "announcementButtonText" TEXT NOT NULL DEFAULT '';
