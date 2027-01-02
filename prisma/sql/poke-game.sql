-- 洞洞樂（PokeBoard、PokePrize、PokeHole、PokeChance、PokeChanceLog）與網站設定的開關欄位，部署新版程式前在 Supabase SQL Editor 執行一次；可重複執行
-- 執行後 `npx prisma migrate diff`（見 docs/deployment.md）應輸出空的 migration
ALTER TABLE "SiteSetting" ADD COLUMN IF NOT EXISTS "pokeGameEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "SiteSetting" ADD COLUMN IF NOT EXISTS "pokeSpendPerChance" INTEGER;

CREATE TABLE IF NOT EXISTS "PokeBoard" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "posterUrl" TEXT NOT NULL DEFAULT '',
    "holeCount" INTEGER NOT NULL,
    "perUserLimit" INTEGER,
    "status" TEXT NOT NULL,
    "openedAt" TIMESTAMP(3),
    "closedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PokeBoard_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "PokePrize" (
    "id" SERIAL NOT NULL,
    "boardId" INTEGER NOT NULL,
    "sort" INTEGER NOT NULL,
    "tier" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "couponId" INTEGER,
    "kitSlug" TEXT,
    "quantity" INTEGER NOT NULL,
    CONSTRAINT "PokePrize_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "PokePrize_boardId_fkey" FOREIGN KEY ("boardId") REFERENCES "PokeBoard"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "PokePrize_boardId_idx" ON "PokePrize"("boardId");

CREATE TABLE IF NOT EXISTS "PokeHole" (
    "id" SERIAL NOT NULL,
    "boardId" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,
    "prizeId" INTEGER,
    "userId" UUID,
    "email" TEXT,
    "pokedAt" TIMESTAMP(3),
    "prizeStatus" TEXT,
    "issue" TEXT,
    "kitGiftId" INTEGER,
    "resolvedAt" TIMESTAMP(3),
    CONSTRAINT "PokeHole_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "PokeHole_boardId_fkey" FOREIGN KEY ("boardId") REFERENCES "PokeBoard"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PokeHole_prizeId_fkey" FOREIGN KEY ("prizeId") REFERENCES "PokePrize"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "PokeHole_boardId_position_key" ON "PokeHole"("boardId", "position");
CREATE INDEX IF NOT EXISTS "PokeHole_boardId_userId_idx" ON "PokeHole"("boardId", "userId");
CREATE INDEX IF NOT EXISTS "PokeHole_userId_idx" ON "PokeHole"("userId");

CREATE TABLE IF NOT EXISTS "PokeChance" (
    "userId" UUID NOT NULL,
    "balance" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PokeChance_pkey" PRIMARY KEY ("userId")
);

CREATE TABLE IF NOT EXISTS "PokeChanceLog" (
    "id" SERIAL NOT NULL,
    "userId" UUID NOT NULL,
    "delta" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "orderId" INTEGER,
    "holeId" INTEGER,
    "note" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PokeChanceLog_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "PokeChanceLog_orderId_reason_key" ON "PokeChanceLog"("orderId", "reason");
CREATE INDEX IF NOT EXISTS "PokeChanceLog_userId_idx" ON "PokeChanceLog"("userId");

-- 只經 server API（Prisma）存取，開啟 RLS 且不建 policy，擋掉 Supabase REST 直接讀寫
ALTER TABLE "PokeBoard" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PokePrize" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PokeHole" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PokeChance" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PokeChanceLog" ENABLE ROW LEVEL SECURITY;

-- 實體獎品：兌換期限與說明、隨哪一筆訂單一起寄出
ALTER TABLE "PokePrize" ADD COLUMN IF NOT EXISTS "redeemBy" TIMESTAMP(3);
ALTER TABLE "PokePrize" ADD COLUMN IF NOT EXISTS "redeemNote" TEXT NOT NULL DEFAULT '';
ALTER TABLE "PokeHole" ADD COLUMN IF NOT EXISTS "orderId" INTEGER;
CREATE INDEX IF NOT EXISTS "PokeHole_orderId_idx" ON "PokeHole"("orderId");
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PokeHole_orderId_fkey') THEN
        ALTER TABLE "PokeHole" ADD CONSTRAINT "PokeHole_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

-- 大獎、開盤後加碼、最後一洞獎
ALTER TABLE "PokePrize" ADD COLUMN IF NOT EXISTS "isGrand" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "PokePrize" ADD COLUMN IF NOT EXISTS "isBoost" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "PokePrize" ADD COLUMN IF NOT EXISTS "isLastHole" BOOLEAN NOT NULL DEFAULT false;

-- 金錢加購洞洞樂（同額購物金）與購物金
ALTER TABLE "SiteSetting" ADD COLUMN IF NOT EXISTS "pokeBuyEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "SiteSetting" ADD COLUMN IF NOT EXISTS "pokeBuyPrice" INTEGER;
ALTER TABLE "SiteSetting" ADD COLUMN IF NOT EXISTS "pokeBuyMaxPerOrder" INTEGER NOT NULL DEFAULT 3;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "creditUsed" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "pokeBuyCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "pokeBuyAmount" INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS "StoreCredit" (
    "userId" UUID NOT NULL,
    "balance" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "StoreCredit_pkey" PRIMARY KEY ("userId")
);
CREATE TABLE IF NOT EXISTS "StoreCreditLog" (
    "id" SERIAL NOT NULL,
    "userId" UUID NOT NULL,
    "delta" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "orderId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StoreCreditLog_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "StoreCreditLog_orderId_reason_key" ON "StoreCreditLog"("orderId", "reason");
CREATE INDEX IF NOT EXISTS "StoreCreditLog_userId_idx" ON "StoreCreditLog"("userId");
ALTER TABLE "StoreCredit" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "StoreCreditLog" ENABLE ROW LEVEL SECURITY;
