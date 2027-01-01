-- 節慶禮（FestivalGift、FestivalGiftClaim）與數位套件禮物的來源欄位，部署新版程式前在 Supabase SQL Editor 執行一次；可重複執行
-- 需先執行 digital-kit-gifts.sql、coupons.sql；執行後 `npx prisma migrate diff`（見 docs/deployment.md）應輸出空的 migration
CREATE TABLE IF NOT EXISTS "FestivalGift" (
    "id" SERIAL NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "message" TEXT NOT NULL DEFAULT '',
    "mode" TEXT NOT NULL,
    "kitSlugs" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "couponIds" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "FestivalGift_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "FestivalGift_slug_key" ON "FestivalGift"("slug");

CREATE TABLE IF NOT EXISTS "FestivalGiftClaim" (
    "id" SERIAL NOT NULL,
    "festivalGiftId" INTEGER NOT NULL,
    "userId" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "kitSlugs" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "couponIds" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FestivalGiftClaim_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "FestivalGiftClaim_festivalGiftId_fkey" FOREIGN KEY ("festivalGiftId") REFERENCES "FestivalGift"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "FestivalGiftClaim_festivalGiftId_userId_key" ON "FestivalGiftClaim"("festivalGiftId", "userId");
CREATE INDEX IF NOT EXISTS "FestivalGiftClaim_userId_idx" ON "FestivalGiftClaim"("userId");

-- 節慶禮領到的數位套件記下來源活動（站長手動送、買就送的是空的）
ALTER TABLE "DigitalKitGift" ADD COLUMN IF NOT EXISTS "festivalGiftId" INTEGER;
CREATE INDEX IF NOT EXISTS "DigitalKitGift_festivalGiftId_idx" ON "DigitalKitGift"("festivalGiftId");

-- 只經 server API（Prisma）存取，開啟 RLS 且不建 policy，擋掉 Supabase REST 直接讀寫
ALTER TABLE "FestivalGift" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "FestivalGiftClaim" ENABLE ROW LEVEL SECURITY;
