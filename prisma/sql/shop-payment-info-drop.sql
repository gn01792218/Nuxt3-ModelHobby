-- 刪除舊的單筆收款帳號資料表（ShopPaymentInfo）：新版程式部署完成、確認收款帳號清單正常後，在 Supabase SQL Editor 執行一次；可重複執行
-- 必須在 shop-payment-accounts.sql 之後、且新版程式已上線才執行（舊程式仍在線上時刪表，結帳、訂單明細與通知信會失敗）
-- 執行後 `npx prisma migrate diff`（見 docs/deployment.md）應輸出空的 migration
DROP TABLE IF EXISTS "ShopPaymentInfo";
