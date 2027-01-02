-- 模幣（CoinBalance、CoinLog）與相關欄位：部署新版程式前在 Supabase SQL Editor 執行一次；可重複執行
-- 部署後另外執行 coins-cleanup.sql 移除購物金與洞洞樂金錢加購的舊欄位、舊資料表
-- 執行後 `npx prisma migrate diff`（見 docs/deployment.md）應輸出空的 migration（cleanup 也執行完之後）
ALTER TABLE "SiteSetting" ADD COLUMN IF NOT EXISTS "coinImageUrl" TEXT NOT NULL DEFAULT '';
ALTER TABLE "SiteSetting" ADD COLUMN IF NOT EXISTS "coinRewardPercent" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "SiteSetting" ADD COLUMN IF NOT EXISTS "coinMaxUsePercent" INTEGER NOT NULL DEFAULT 30;
ALTER TABLE "Listing" ADD COLUMN IF NOT EXISTS "coinReward" INTEGER;
ALTER TABLE "Coupon" ADD COLUMN IF NOT EXISTS "coinBonus" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "DigitalKitSetting" ADD COLUMN IF NOT EXISTS "coinPrice" INTEGER;
ALTER TABLE "DigitalKitGift" ADD COLUMN IF NOT EXISTS "coinSpent" INTEGER;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "coinUsed" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "coinReward" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "couponCoinReward" INTEGER NOT NULL DEFAULT 0;

-- 只送模幣的優惠券領取時沒有訂單
ALTER TABLE "CouponRedemption" ALTER COLUMN "orderId" DROP NOT NULL;
ALTER TABLE "CouponRedemption" ADD COLUMN IF NOT EXISTS "email" TEXT;

CREATE TABLE IF NOT EXISTS "CoinBalance" (
    "userId" UUID NOT NULL,
    "balance" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CoinBalance_pkey" PRIMARY KEY ("userId")
);
CREATE TABLE IF NOT EXISTS "CoinLog" (
    "id" SERIAL NOT NULL,
    "userId" UUID NOT NULL,
    "delta" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "orderId" INTEGER,
    "couponId" INTEGER,
    "kitSlug" TEXT,
    "note" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CoinLog_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "CoinLog_orderId_reason_key" ON "CoinLog"("orderId", "reason");
CREATE INDEX IF NOT EXISTS "CoinLog_userId_idx" ON "CoinLog"("userId");
ALTER TABLE "CoinBalance" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CoinLog" ENABLE ROW LEVEL SECURITY;
