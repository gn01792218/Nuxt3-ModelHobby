-- 訂單加上賣貨便賣場連結（Order.myshipUrl），部署新版程式前在 Supabase SQL Editor 執行一次；可重複執行
-- 執行後 `npx prisma migrate diff`（見 docs/deployment.md）應輸出空的 migration
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "myshipUrl" TEXT;
