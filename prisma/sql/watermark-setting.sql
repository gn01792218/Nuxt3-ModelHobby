-- 新增圖片浮水印設定資料表（WatermarkSetting），部署新版程式前在 Supabase SQL Editor 執行一次；執行後 `npx prisma db push` 應顯示已同步、不需再變更
CREATE TABLE IF NOT EXISTS "WatermarkSetting" (
    "id" INTEGER NOT NULL DEFAULT 1,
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
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "WatermarkSetting_pkey" PRIMARY KEY ("id")
);

-- 只經 server API（Prisma）存取，開啟 RLS 且不建 policy，擋掉 Supabase REST 直接讀寫
ALTER TABLE "WatermarkSetting" ENABLE ROW LEVEL SECURITY;
