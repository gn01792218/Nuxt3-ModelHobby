-- 優惠券使用紀錄新增退回時間（releasedAt）：訂單在確認入帳前取消（買家取消、站長取消、逾期自動取消）時退回使用次數，紀錄保留並標示已退回；部署新版程式前在 Supabase SQL Editor 執行一次（可重複執行）
ALTER TABLE "CouponRedemption" ADD COLUMN IF NOT EXISTS "releasedAt" TIMESTAMP(3);
