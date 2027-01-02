-- 刪掉舊的整數回饋比例欄位（已改用 coinRewardRate，可到小數 2 位）：新版程式部署完成後才執行一次；可重複執行
ALTER TABLE "SiteSetting" DROP COLUMN IF EXISTS "coinRewardPercent";
