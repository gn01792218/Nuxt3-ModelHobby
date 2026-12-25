-- 模型的品牌、比例、題材選項改存資料表（ModelOption），部署新版程式前在 Supabase SQL Editor 執行一次；可重複執行
-- 執行後 `npx prisma db push` 應顯示已同步、不需再變更
CREATE TABLE IF NOT EXISTS "ModelOption" (
    "id" SERIAL NOT NULL,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ModelOption_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "ModelOption_kind_name_key" ON "ModelOption"("kind", "name");
CREATE INDEX IF NOT EXISTS "ModelOption_kind_sortOrder_idx" ON "ModelOption"("kind", "sortOrder");

-- 只經 server API（Prisma）存取，開啟 RLS 且不建 policy，擋掉 Supabase REST 直接讀寫
ALTER TABLE "ModelOption" ENABLE ROW LEVEL SECURITY;

-- 初始資料：原本程式內建的選項（依原本順序），系統保留選項（無比例、其他_未知品牌、其他）不寫入
INSERT INTO "ModelOption" ("kind", "name", "sortOrder", "updatedAt")
SELECT v.kind, v.name, v.ord, CURRENT_TIMESTAMP
FROM (VALUES
    ('brand', '小號手_Tumpeter', 1), ('brand', '小號手_HobbyBoss', 2), ('brand', '萌_Meng', 3),
    ('brand', '愛德美_Academy', 4), ('brand', '義大利_Italeri', 5), ('brand', '田宮_Tamiya', 6),
    ('brand', '長谷川_Hasegawa', 7), ('brand', '富士美_Fujimi', 8), ('brand', '六分儀_S-Model', 9),
    ('brand', '4D模型_4D-Model', 10), ('brand', '虎牌_Tiger', 11), ('brand', '睿智_Riich', 12),
    ('brand', '搜模閣_Modelcollect', 13), ('brand', '鷹翔_Flvhawk', 14), ('brand', '紅星_Zvezda', 15),
    ('brand', 'UM_Unimodel', 16), ('brand', '黃蜂_Vespid', 17), ('brand', '威龍_Dragon', 18),
    ('brand', '摩動核_MOTOR_NUCLEAR', 19), ('brand', 'SpecialHobby', 20), ('brand', '株式會社LS_Sun Light', 21),
    ('brand', '萬代_Bandai', 22), ('brand', '邊境模型_Border model', 23),
    ('scale', '1:700', 1), ('scale', '1:350', 2), ('scale', '1:144', 3), ('scale', '1:100', 4),
    ('scale', '1:72', 5), ('scale', '1:48', 6), ('scale', '1:35', 7),
    ('theme', '一戰', 1), ('theme', '二戰', 2), ('theme', '八年抗戰', 3), ('theme', '韓戰', 4),
    ('theme', '第二次中東戰爭', 5), ('theme', '越戰', 6), ('theme', '現代', 7), ('theme', '冷戰', 8),
    ('theme', '機甲', 9), ('theme', '鋼彈', 10), ('theme', '魔戒', 11)
) AS v(kind, name, ord)
ON CONFLICT ("kind", "name") DO NOTHING;

-- 補上模型已使用、但不在上面清單的值（排在最後），避免舊資料在下拉選單裡選不到
INSERT INTO "ModelOption" ("kind", "name", "sortOrder", "updatedAt")
SELECT used.kind, used.name, 1000 + ROW_NUMBER() OVER (PARTITION BY used.kind ORDER BY used.name), CURRENT_TIMESTAMP
FROM (
    SELECT DISTINCT 'brand' AS kind, "brand" AS name FROM "MyModel" WHERE "brand" IS NOT NULL AND btrim("brand") <> '' AND "brand" <> '其他_未知品牌'
    UNION
    SELECT DISTINCT 'scale', "scale" FROM "MyModel" WHERE "scale" IS NOT NULL AND btrim("scale") <> '' AND "scale" <> '無比例'
    UNION
    SELECT DISTINCT 'theme', "theme" FROM "MyModel" WHERE btrim("theme") <> '' AND "theme" <> '其他'
) AS used
ON CONFLICT ("kind", "name") DO NOTHING;

-- 檢查：各種類的選項數量
SELECT "kind", COUNT(*) FROM "ModelOption" GROUP BY "kind" ORDER BY "kind";
