-- 購買紀錄新增站長備註（note，多行純文字），已在正式資料庫執行；新環境部署前在 Supabase SQL Editor 執行一次，執行後 `npx prisma db push` 應顯示已同步、不需再變更
ALTER TABLE "PurchaseInfo" ADD COLUMN "note" TEXT;
