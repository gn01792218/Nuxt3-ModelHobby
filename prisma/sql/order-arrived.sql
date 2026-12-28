-- 訂單新增商品到店時間（Order.arrivedAt，交貨便／店到店由站長標記已到店），部署新版程式前在 Supabase SQL Editor 執行一次；可重複執行
-- 只新增欄位（舊程式不會讀到，先執行不影響線上）；執行後 `npx prisma migrate diff`（見 docs/deployment.md）應輸出空的 migration
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "arrivedAt" TIMESTAMP(3);
