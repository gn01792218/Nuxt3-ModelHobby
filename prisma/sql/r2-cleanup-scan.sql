-- R2 圖片清理的上次掃描結果（R2CleanupScan），部署新版程式前在 Supabase SQL Editor 執行一次；執行後 `npx prisma db push` 應顯示已同步、不需再變更
CREATE TABLE IF NOT EXISTS "R2CleanupScan" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "result" JSONB NOT NULL,
    "scannedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "R2CleanupScan_pkey" PRIMARY KEY ("id")
);

-- 只經 server API（Prisma）存取，開啟 RLS 且不建 policy，擋掉 Supabase REST 直接讀寫
ALTER TABLE "R2CleanupScan" ENABLE ROW LEVEL SECURITY;
