-- 移除購物金與洞洞樂金錢加購（改用模幣）：新版程式部署完成後才在 Supabase SQL Editor 執行一次；可重複執行
-- 先檢查沒有人有購物金餘額、也沒有訂單用過購物金或金錢加購；有的話整段停止、不刪任何東西，請先聯絡處理
DO $$
DECLARE
    col TEXT;
    used BOOLEAN;
BEGIN
    IF to_regclass('"StoreCredit"') IS NOT NULL AND EXISTS (SELECT 1 FROM "StoreCredit" WHERE "balance" <> 0) THEN
        RAISE EXCEPTION '還有會員持有購物金餘額，停止移除';
    END IF;
    -- 每個欄位各自檢查、用動態 SQL 查詢：上次只刪掉部分欄位時重跑也不會因欄位不存在而失敗
    FOREACH col IN ARRAY ARRAY['creditUsed', 'pokeBuyAmount'] LOOP
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'Order' AND column_name = col) THEN
            EXECUTE format('SELECT EXISTS (SELECT 1 FROM "Order" WHERE %I <> 0)', col) INTO used;
            IF used THEN
                RAISE EXCEPTION '有訂單用過購物金或洞洞樂金錢加購（%），停止移除', col;
            END IF;
        END IF;
    END LOOP;
END $$;

ALTER TABLE "Order" DROP COLUMN IF EXISTS "creditUsed";
ALTER TABLE "Order" DROP COLUMN IF EXISTS "pokeBuyCount";
ALTER TABLE "Order" DROP COLUMN IF EXISTS "pokeBuyAmount";
ALTER TABLE "SiteSetting" DROP COLUMN IF EXISTS "pokeBuyEnabled";
ALTER TABLE "SiteSetting" DROP COLUMN IF EXISTS "pokeBuyPrice";
ALTER TABLE "SiteSetting" DROP COLUMN IF EXISTS "pokeBuyMaxPerOrder";
DROP TABLE IF EXISTS "StoreCreditLog";
DROP TABLE IF EXISTS "StoreCredit";
