-- 超商運費級距表（ShippingFeeSetting，全站一筆），部署新版程式前在 Supabase SQL Editor 執行一次；可重複執行
-- 沒有資料時程式使用 data/shop.ts 的預設表，站長在後台「運費設定」儲存後才寫入
-- 執行後 `npx prisma migrate diff`（見 docs/deployment.md）應輸出空的 migration
CREATE TABLE IF NOT EXISTS "ShippingFeeSetting" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "tiers" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ShippingFeeSetting_pkey" PRIMARY KEY ("id")
);

-- 只經 server API（Prisma）存取，開啟 RLS 且不建 policy，擋掉 Supabase REST 直接讀寫
ALTER TABLE "ShippingFeeSetting" ENABLE ROW LEVEL SECURITY;
