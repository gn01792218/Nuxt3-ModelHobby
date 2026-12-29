-- 購買紀錄新增賣出手續費子表（PurchaseInfoSellingFee）與賣出備註欄位（sellingNote），部署新版程式前在 Supabase SQL Editor 執行一次；可重複執行
-- 執行後依 docs/deployment.md 用 `npx prisma migrate diff` 確認輸出是空的 migration，並確認新資料表的 RLS 已開啟
BEGIN;

ALTER TABLE "PurchaseInfo" ADD COLUMN IF NOT EXISTS "sellingNote" TEXT;

CREATE TABLE IF NOT EXISTS "PurchaseInfoSellingFee" (
    "id" SERIAL NOT NULL,
    "purchaseInfoId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    CONSTRAINT "PurchaseInfoSellingFee_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "PurchaseInfoSellingFee_purchaseInfoId_idx" ON "PurchaseInfoSellingFee"("purchaseInfoId");

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PurchaseInfoSellingFee_purchaseInfoId_fkey') THEN
        ALTER TABLE "PurchaseInfoSellingFee"
            ADD CONSTRAINT "PurchaseInfoSellingFee_purchaseInfoId_fkey"
            FOREIGN KEY ("purchaseInfoId") REFERENCES "PurchaseInfo"("id")
            ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- 與其他資料表一致：開啟 RLS 且不建 policy，只允許 server 端以資料庫連線存取
ALTER TABLE "PurchaseInfoSellingFee" ENABLE ROW LEVEL SECURITY;

COMMIT;
