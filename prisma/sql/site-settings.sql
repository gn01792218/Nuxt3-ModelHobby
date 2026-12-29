-- 網站設定（SiteSetting，全站一筆），部署新版程式前在 Supabase SQL Editor 執行一次；可重複執行
-- 沒有資料時程式使用 utils/siteSetting.ts 的預設值，站長在後台「網站設定」儲存後才寫入
-- 執行後 `npx prisma migrate diff`（見 docs/deployment.md）應輸出空的 migration
CREATE TABLE IF NOT EXISTS "SiteSetting" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "siteName" TEXT NOT NULL,
    "shortName" TEXT NOT NULL DEFAULT '',
    "headerTitle" TEXT NOT NULL DEFAULT '',
    "headerTitleAccent" TEXT NOT NULL DEFAULT '',
    "headerSubtitle" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL,
    "logoUrl" TEXT NOT NULL DEFAULT '',
    "faviconUrl" TEXT NOT NULL DEFAULT '',
    "ogImageUrl" TEXT NOT NULL DEFAULT '',
    "announcementEnabled" BOOLEAN NOT NULL DEFAULT false,
    "announcementText" TEXT NOT NULL DEFAULT '',
    "announcementLink" TEXT NOT NULL DEFAULT '',
    "announcementTone" TEXT NOT NULL DEFAULT 'info',
    "announcementStartsAt" TIMESTAMP(3),
    "announcementEndsAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SiteSetting_pkey" PRIMARY KEY ("id")
);

-- 已建過表的資料庫補上後來新增的欄位（空字串代表用預設簡稱）
ALTER TABLE "SiteSetting" ADD COLUMN IF NOT EXISTS "shortName" TEXT NOT NULL DEFAULT '';

-- 只經 server API（Prisma）存取，開啟 RLS 且不建 policy，擋掉 Supabase REST 直接讀寫
ALTER TABLE "SiteSetting" ENABLE ROW LEVEL SECURITY;
