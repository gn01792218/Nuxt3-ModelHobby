-- 瀏覽統計（SiteViewDaily、PageViewDaily、SourceVisitDaily、ItemViewDaily、ViewDedupe），部署新版程式前在 Supabase SQL Editor 執行一次；可重複執行
-- 執行後 `npx prisma migrate diff --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --script` 應輸出空的 migration
CREATE TABLE IF NOT EXISTS "SiteViewDaily" (
    "day" DATE NOT NULL,
    "views" INTEGER NOT NULL DEFAULT 0,
    "visitors" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "SiteViewDaily_pkey" PRIMARY KEY ("day")
);

CREATE TABLE IF NOT EXISTS "PageViewDaily" (
    "day" DATE NOT NULL,
    "page" TEXT NOT NULL,
    "views" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "PageViewDaily_pkey" PRIMARY KEY ("day", "page")
);

CREATE TABLE IF NOT EXISTS "SourceVisitDaily" (
    "day" DATE NOT NULL,
    "source" TEXT NOT NULL,
    "visits" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "SourceVisitDaily_pkey" PRIMARY KEY ("day", "source")
);

CREATE TABLE IF NOT EXISTS "ItemViewDaily" (
    "day" DATE NOT NULL,
    "kind" TEXT NOT NULL,
    "itemId" INTEGER NOT NULL,
    "views" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "ItemViewDaily_pkey" PRIMARY KEY ("day", "kind", "itemId")
);
CREATE INDEX IF NOT EXISTS "ItemViewDaily_kind_itemId_idx" ON "ItemViewDaily"("kind", "itemId");

CREATE TABLE IF NOT EXISTS "ViewDedupe" (
    "day" DATE NOT NULL,
    "visitorHash" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    CONSTRAINT "ViewDedupe_pkey" PRIMARY KEY ("day", "visitorHash", "key")
);

-- 只經 server API（Prisma）存取，開啟 RLS 且不建 policy，擋掉 Supabase REST 直接讀寫
ALTER TABLE "SiteViewDaily" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PageViewDaily" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SourceVisitDaily" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ItemViewDaily" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ViewDedupe" ENABLE ROW LEVEL SECURITY;
