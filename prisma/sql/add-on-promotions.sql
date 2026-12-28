-- 加購活動（AddOnPromotion、AddOnItem）與訂單明細的加購快照欄位，部署新版程式前在 Supabase SQL Editor 執行一次；可重複執行
-- 只新增資料表與欄位（舊程式不會讀到，先執行不影響線上）；執行後 `npx prisma migrate diff`（見 docs/deployment.md）應輸出空的 migration
CREATE TABLE IF NOT EXISTS "AddOnPromotion" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "minMainAmount" INTEGER NOT NULL DEFAULT 0,
    "mainListingIds" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AddOnPromotion_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "AddOnItem" (
    "id" SERIAL NOT NULL,
    "promotionId" INTEGER NOT NULL,
    "listingId" INTEGER NOT NULL,
    "price" INTEGER NOT NULL,
    "limitPerMain" INTEGER NOT NULL DEFAULT 1,
    CONSTRAINT "AddOnItem_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "AddOnItem_promotionId_fkey" FOREIGN KEY ("promotionId") REFERENCES "AddOnPromotion"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "AddOnItem_promotionId_listingId_key" ON "AddOnItem"("promotionId", "listingId");
CREATE INDEX IF NOT EXISTS "AddOnItem_listingId_idx" ON "AddOnItem"("listingId");

-- 訂單明細：以加購價計算的件數、少收的金額、活動名稱與 id 快照
ALTER TABLE "OrderItem" ADD COLUMN IF NOT EXISTS "addOnQuantity" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "OrderItem" ADD COLUMN IF NOT EXISTS "addOnDiscount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "OrderItem" ADD COLUMN IF NOT EXISTS "addOnTitle" TEXT;
ALTER TABLE "OrderItem" ADD COLUMN IF NOT EXISTS "addOnPromotionIds" INTEGER[] DEFAULT ARRAY[]::INTEGER[];

-- 只經 server API（Prisma）存取，開啟 RLS 且不建 policy，擋掉 Supabase REST 直接讀寫
ALTER TABLE "AddOnPromotion" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AddOnItem" ENABLE ROW LEVEL SECURITY;
