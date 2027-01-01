-- 數位套件販售：套件售價與上架設定、訂單的不可退款同意時間、訂單明細的套件欄位；部署新版程式前在 Supabase SQL Editor 執行一次；可重複執行
-- 需先執行 shop-orders.sql、digital-kit-settings.sql；執行後 `npx prisma migrate diff`（見 docs/deployment.md）應輸出空的 migration
ALTER TABLE "DigitalKitSetting" ADD COLUMN IF NOT EXISTS "price" INTEGER;
ALTER TABLE "DigitalKitSetting" ADD COLUMN IF NOT EXISTS "onSale" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "DigitalKitSetting" ADD COLUMN IF NOT EXISTS "saleNote" TEXT NOT NULL DEFAULT '';

ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "noRefundAgreedAt" TIMESTAMP(3);

ALTER TABLE "OrderItem" ALTER COLUMN "modelId" DROP NOT NULL;
ALTER TABLE "OrderItem" ALTER COLUMN "sourcePurchaseInfoId" DROP NOT NULL;
ALTER TABLE "OrderItem" ADD COLUMN IF NOT EXISTS "kitSlug" TEXT;
CREATE INDEX IF NOT EXISTS "OrderItem_kitSlug_idx" ON "OrderItem"("kitSlug");
