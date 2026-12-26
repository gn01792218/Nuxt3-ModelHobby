-- 訂單新增約定的面交地點欄位（meetupPlace），部署新版程式前在 Supabase SQL Editor 執行一次；執行後 `npx prisma db push` 應顯示已同步、不需再變更
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "meetupPlace" TEXT;
