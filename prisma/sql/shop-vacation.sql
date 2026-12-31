-- 商店休假設定（ShopVacation）：scope 為 'site'（全站）或賣家帳號的 userId，部署新版程式前在 Supabase SQL Editor 執行一次；可重複執行
-- 沒有資料時視為營業中，站長在「賣場管理 → 賣場設定 → 休假模式」儲存後才寫入
-- 執行後 `npx prisma migrate diff`（見 docs/deployment.md）應輸出空的 migration
CREATE TABLE IF NOT EXISTS "ShopVacation" (
    "scope" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "message" TEXT NOT NULL DEFAULT '',
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "returnDate" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ShopVacation_pkey" PRIMARY KEY ("scope")
);

-- 只經 server API（Prisma）存取，開啟 RLS 且不建 policy，擋掉 Supabase REST 直接讀寫
ALTER TABLE "ShopVacation" ENABLE ROW LEVEL SECURITY;

-- 賣家休假依模型的建立者（MyModel.userId）判斷，沒有建立者的舊模型補上站長帳號，否則站長的「我的商店」休假管不到這些商品
-- 把下面的 <站長 email> 換成 .env 的 OWNER_EMAIL 再執行；可先用 SELECT count(*) FROM "MyModel" WHERE "userId" IS NULL; 確認筆數
UPDATE "MyModel"
SET "userId" = (SELECT id FROM auth.users WHERE email = '<站長 email>')
WHERE "userId" IS NULL
  AND EXISTS (SELECT 1 FROM auth.users WHERE email = '<站長 email>');
