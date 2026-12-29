-- 作者頻道（Creator）與完成資訊的作者欄位，部署新版程式前在 Supabase SQL Editor 執行一次；可重複執行
-- 完成資訊的 creatorId 與 authorName 都沒填時，前台顯示預設頻道（排序最前面的頻道）
-- 執行後 `npx prisma migrate diff`（見 docs/deployment.md）應輸出空的 migration
CREATE TABLE IF NOT EXISTS "Creator" (
    "id" SERIAL NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "avatarUrl" TEXT NOT NULL DEFAULT '',
    "bannerUrl" TEXT NOT NULL DEFAULT '',
    "bio" TEXT NOT NULL DEFAULT '',
    "links" JSONB NOT NULL DEFAULT '{}',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Creator_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Creator_slug_key" ON "Creator"("slug");

-- 預設頻道：還沒有任何頻道時建立
INSERT INTO "Creator" ("slug", "name", "updatedAt")
SELECT 'mengze', '洪夢澤', CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "Creator");

ALTER TABLE "ModelFinishInfo" ADD COLUMN IF NOT EXISTS "creatorId" INTEGER;
ALTER TABLE "ModelFinishInfo" ADD COLUMN IF NOT EXISTS "authorName" TEXT;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ModelFinishInfo_creatorId_fkey') THEN
        ALTER TABLE "ModelFinishInfo"
            ADD CONSTRAINT "ModelFinishInfo_creatorId_fkey"
            FOREIGN KEY ("creatorId") REFERENCES "Creator"("id")
            ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;
CREATE INDEX IF NOT EXISTS "ModelFinishInfo_creatorId_idx" ON "ModelFinishInfo"("creatorId");

-- 只經 server API（Prisma）存取，開啟 RLS 且不建 policy，擋掉 Supabase REST 直接讀寫
ALTER TABLE "Creator" ENABLE ROW LEVEL SECURITY;
