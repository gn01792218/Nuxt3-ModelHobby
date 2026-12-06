-- 購買紀錄結構調整，部署新版程式前在 Supabase SQL Editor 執行一次；執行後 `npx prisma db push` 應顯示已同步、不需再變更
-- 1. 完成資訊與購買紀錄改成一對多：對應欄位從 ModelFinishInfo.purchaseInfoId 搬到 PurchaseInfo.finishInfoId，保留既有對應
-- 2. 購買紀錄新增賣出通路（sellingChannel）與通路說明（sellingChannelNote），舊紀錄為 null（未記錄）
BEGIN;

ALTER TABLE "PurchaseInfo" ADD COLUMN "finishInfoId" INTEGER;

UPDATE "PurchaseInfo" AS p
SET "finishInfoId" = f."id"
FROM "ModelFinishInfo" AS f
WHERE f."purchaseInfoId" = p."id";

ALTER TABLE "PurchaseInfo"
    ADD CONSTRAINT "PurchaseInfo_finishInfoId_fkey"
    FOREIGN KEY ("finishInfoId") REFERENCES "ModelFinishInfo"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "PurchaseInfo_finishInfoId_idx" ON "PurchaseInfo"("finishInfoId");

-- 舊欄位的唯一索引與外鍵會隨欄位一起刪除
ALTER TABLE "ModelFinishInfo" DROP COLUMN "purchaseInfoId";

ALTER TABLE "PurchaseInfo" ADD COLUMN "sellingChannel" TEXT;
ALTER TABLE "PurchaseInfo" ADD COLUMN "sellingChannelNote" TEXT;

COMMIT;
