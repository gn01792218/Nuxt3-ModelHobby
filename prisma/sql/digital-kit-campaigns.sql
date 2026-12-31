-- 數位套件「買就送」活動（DigitalKitCampaign）與禮物的來源欄位，部署新版程式前在 Supabase SQL Editor 執行一次；可重複執行
-- 需先執行 digital-kit-gifts.sql；執行後 `npx prisma migrate diff`（見 docs/deployment.md）應輸出空的 migration
CREATE TABLE IF NOT EXISTS "DigitalKitCampaign" (
    "id" SERIAL NOT NULL,
    "kitSlug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL DEFAULT '',
    "listingIds" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "perOrder" INTEGER NOT NULL DEFAULT 1,
    "perItem" BOOLEAN NOT NULL DEFAULT false,
    "perUserLimit" INTEGER,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DigitalKitCampaign_pkey" PRIMARY KEY ("id")
);

-- 活動送出的禮物記下活動與訂單（站長手動送的兩欄都是空的）
ALTER TABLE "DigitalKitGift" ADD COLUMN IF NOT EXISTS "campaignId" INTEGER;
ALTER TABLE "DigitalKitGift" ADD COLUMN IF NOT EXISTS "orderId" INTEGER;
CREATE INDEX IF NOT EXISTS "DigitalKitGift_campaignId_idx" ON "DigitalKitGift"("campaignId");
CREATE INDEX IF NOT EXISTS "DigitalKitGift_orderId_idx" ON "DigitalKitGift"("orderId");

-- 送幾盒的設定（舊資料表補欄位）：每張訂單幾盒、是否依活動商品件數倍增、每人上限
ALTER TABLE "DigitalKitCampaign" ADD COLUMN IF NOT EXISTS "perOrder" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "DigitalKitCampaign" ADD COLUMN IF NOT EXISTS "perItem" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "DigitalKitCampaign" ADD COLUMN IF NOT EXISTS "perUserLimit" INTEGER;

-- 只經 server API（Prisma）存取，開啟 RLS 且不建 policy，擋掉 Supabase REST 直接讀寫
ALTER TABLE "DigitalKitCampaign" ENABLE ROW LEVEL SECURITY;
