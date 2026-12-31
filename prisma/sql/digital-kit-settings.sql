-- 數位套件的站長設定（DigitalKitSetting，目前是限量總數），部署新版程式前在 Supabase SQL Editor 執行一次；可重複執行
-- 執行後 `npx prisma migrate diff`（見 docs/deployment.md）應輸出空的 migration
CREATE TABLE IF NOT EXISTS "DigitalKitSetting" (
    "kitSlug" TEXT NOT NULL,
    "stockLimit" INTEGER,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DigitalKitSetting_pkey" PRIMARY KEY ("kitSlug")
);

-- 只經 server API（Prisma）存取，開啟 RLS 且不建 policy，擋掉 Supabase REST 直接讀寫
ALTER TABLE "DigitalKitSetting" ENABLE ROW LEVEL SECURITY;
