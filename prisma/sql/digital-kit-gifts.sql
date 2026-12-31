-- 數位組裝套件禮物（DigitalKitGift）：站長送給會員的套件與收禮者的組裝進度，部署新版程式前在 Supabase SQL Editor 執行一次；可重複執行
-- 執行後 `npx prisma migrate diff`（見 docs/deployment.md）應輸出空的 migration
CREATE TABLE IF NOT EXISTS "DigitalKitGift" (
    "id" SERIAL NOT NULL,
    "kitSlug" TEXT NOT NULL,
    "userId" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "message" TEXT NOT NULL DEFAULT '',
    "title" TEXT NOT NULL DEFAULT '',
    "progress" JSONB,
    "openedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "shareToken" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DigitalKitGift_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "DigitalKitGift_shareToken_key" ON "DigitalKitGift"("shareToken");
-- 同一盒可以重複送給同一位會員：舊版的「每人每盒一份」唯一鍵拿掉，改成一般索引
DROP INDEX IF EXISTS "DigitalKitGift_kitSlug_userId_key";
CREATE INDEX IF NOT EXISTS "DigitalKitGift_kitSlug_userId_idx" ON "DigitalKitGift"("kitSlug", "userId");
-- 收禮者自己取的作品名稱（舊資料表補欄位）
ALTER TABLE "DigitalKitGift" ADD COLUMN IF NOT EXISTS "title" TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS "DigitalKitGift_userId_idx" ON "DigitalKitGift"("userId");

-- 只經 server API（Prisma）存取，開啟 RLS 且不建 policy，擋掉 Supabase REST 直接讀寫
ALTER TABLE "DigitalKitGift" ENABLE ROW LEVEL SECURITY;
