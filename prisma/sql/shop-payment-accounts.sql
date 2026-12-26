-- 收款帳號改成可存多組（ShopPaymentAccount，同時最多一組使用中），部署新版程式前在 Supabase SQL Editor 執行一次；可重複執行
-- 會把舊的單筆收款帳號（ShopPaymentInfo）搬過來設成使用中；舊表先保留給部署完成前仍在線上的舊程式讀取，部署完成後再執行 shop-payment-info-drop.sql 刪除
-- 執行後到部署完成前不要修改收款帳號（舊程式改的是舊表，不會搬到新表）；這段期間 `npx prisma migrate diff`（見 docs/deployment.md）只會多出刪除 ShopPaymentInfo 一項
-- 「同時最多一組使用中」由 server 寫入時的 advisory lock 保證（Prisma schema 無法描述部分唯一索引，加了會讓同步檢查永遠有差異）
CREATE TABLE IF NOT EXISTS "ShopPaymentAccount" (
    "id" SERIAL NOT NULL,
    "label" TEXT NOT NULL DEFAULT '',
    "bankCode" TEXT NOT NULL,
    "bankName" TEXT NOT NULL,
    "accountNo" TEXT NOT NULL,
    "accountName" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ShopPaymentAccount_pkey" PRIMARY KEY ("id")
);

-- 只經 server API（Prisma）存取，開啟 RLS 且不建 policy，擋掉 Supabase REST 直接讀寫
ALTER TABLE "ShopPaymentAccount" ENABLE ROW LEVEL SECURITY;

-- 搬移舊的收款帳號（四個欄位都有填才搬），新表已經有資料時不重複搬
DO $$
BEGIN
    IF to_regclass('public."ShopPaymentInfo"') IS NOT NULL THEN
        INSERT INTO "ShopPaymentAccount" ("bankCode", "bankName", "accountNo", "accountName", "isActive", "updatedAt")
        SELECT "bankCode", "bankName", "accountNo", "accountName", true, CURRENT_TIMESTAMP
        FROM "ShopPaymentInfo"
        WHERE "bankCode" <> '' AND "bankName" <> '' AND "accountNo" <> '' AND "accountName" <> ''
          AND NOT EXISTS (SELECT 1 FROM "ShopPaymentAccount");
    END IF;
END $$;

-- 檢查：應該只有一組 isActive = true
SELECT "id", "bankCode", "bankName", "isActive" FROM "ShopPaymentAccount" ORDER BY "id";
