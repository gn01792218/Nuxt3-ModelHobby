-- 購買紀錄、完成資訊、收藏依 modelId 查詢用的索引（模型清單與收藏 API 都以 WHERE "modelId" IN (...) 查關聯），在 Supabase SQL Editor 執行一次；可重複執行
-- 只新增索引，不影響線上程式；執行後 `npx prisma migrate diff`（見 docs/deployment.md）應輸出空的 migration
CREATE INDEX IF NOT EXISTS "PurchaseInfo_modelId_idx" ON "PurchaseInfo"("modelId");
CREATE INDEX IF NOT EXISTS "ModelFinishInfo_modelId_idx" ON "ModelFinishInfo"("modelId");
CREATE INDEX IF NOT EXISTS "Favorite_modelId_idx" ON "Favorite"("modelId");
