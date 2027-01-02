-- 模幣全站回饋：開關、可到小數 2 位的回饋比例（新欄位 coinRewardRate，沿用舊整數欄位的值）、公告列輪播的回饋公告文字
-- 部署新版程式前在 Supabase SQL Editor 執行一次；可重複執行
-- 部署完成後另外執行 coin-reward-settings-cleanup.sql 刪掉舊的整數欄位 coinRewardPercent
ALTER TABLE "SiteSetting" ADD COLUMN IF NOT EXISTS "coinRewardEnabled" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "SiteSetting" ADD COLUMN IF NOT EXISTS "coinAnnouncementText" TEXT NOT NULL DEFAULT '';

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'SiteSetting' AND column_name = 'coinRewardRate') THEN
        ALTER TABLE "SiteSetting" ADD COLUMN "coinRewardRate" DOUBLE PRECISION NOT NULL DEFAULT 1;
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'SiteSetting' AND column_name = 'coinRewardPercent') THEN
            UPDATE "SiteSetting" SET "coinRewardRate" = "coinRewardPercent";
        END IF;
    END IF;
END $$;
