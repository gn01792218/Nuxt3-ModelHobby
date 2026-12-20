-- 賣家聯絡資訊新增聯絡購買訊息開頭欄位（buyMessage），部署新版程式前在 Supabase SQL Editor 執行一次；執行後 `npx prisma db push` 應顯示已同步、不需再變更
ALTER TABLE "ShopContactInfo" ADD COLUMN IF NOT EXISTS "buyMessage" TEXT NOT NULL DEFAULT '';
