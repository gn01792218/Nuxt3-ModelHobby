-- 購買紀錄新增追加金額子表（PurchaseInfoExtraCost），已在正式資料庫執行；新環境部署前在 Supabase SQL Editor 執行一次，執行後 `npx prisma db push` 應顯示已同步、不需再變更
BEGIN;

CREATE TABLE "PurchaseInfoExtraCost" (
    "id" SERIAL NOT NULL,
    "purchaseInfoId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL,
    "exchangeRate" DOUBLE PRECISION,
    "date" TIMESTAMP(3),
    CONSTRAINT "PurchaseInfoExtraCost_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PurchaseInfoExtraCost_purchaseInfoId_idx" ON "PurchaseInfoExtraCost"("purchaseInfoId");

ALTER TABLE "PurchaseInfoExtraCost"
    ADD CONSTRAINT "PurchaseInfoExtraCost_purchaseInfoId_fkey"
    FOREIGN KEY ("purchaseInfoId") REFERENCES "PurchaseInfo"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

-- 與其他資料表一致：開啟 RLS 且不建 policy，只允許 server 端以資料庫連線存取
ALTER TABLE "PurchaseInfoExtraCost" ENABLE ROW LEVEL SECURITY;

COMMIT;
