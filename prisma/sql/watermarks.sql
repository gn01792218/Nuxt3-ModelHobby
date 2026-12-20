-- 浮水印改為可存多組（Watermark），部署新版程式前在 Supabase SQL Editor 執行一次；執行後 `npx prisma db push` 應顯示已同步、不需再變更
CREATE TABLE IF NOT EXISTS "Watermark" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "mode" TEXT NOT NULL DEFAULT 'text',
    "text" TEXT NOT NULL DEFAULT '',
    "textColor" TEXT NOT NULL DEFAULT '#ffffff',
    "fontFamily" TEXT NOT NULL DEFAULT 'sans-serif',
    "fontBold" BOOLEAN NOT NULL DEFAULT true,
    "logoUrl" TEXT NOT NULL DEFAULT '',
    "position" TEXT NOT NULL DEFAULT 'bottom-right',
    "tile" BOOLEAN NOT NULL DEFAULT false,
    "tileGap" INTEGER NOT NULL DEFAULT 80,
    "scale" INTEGER NOT NULL DEFAULT 25,
    "opacity" INTEGER NOT NULL DEFAULT 60,
    "rotation" INTEGER NOT NULL DEFAULT 0,
    "margin" INTEGER NOT NULL DEFAULT 3,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Watermark_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Watermark_name_key" ON "Watermark"("name");

-- 只經 server API（Prisma）存取，開啟 RLS 且不建 policy，擋掉 Supabase REST 直接讀寫
ALTER TABLE "Watermark" ENABLE ROW LEVEL SECURITY;

-- 移除單筆版的舊資料表（沒有資料，不需搬移）
DROP TABLE IF EXISTS "WatermarkSetting";
