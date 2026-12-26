-- 購物車與訂單（Order、OrderItem）、收款帳號（ShopPaymentInfo），部署新版程式前在 Supabase SQL Editor 執行一次；執行後 `npx prisma db push` 應顯示已同步、不需再變更
CREATE TABLE IF NOT EXISTS "Order" (
    "id" SERIAL NOT NULL,
    "orderNo" TEXT NOT NULL,
    "userId" UUID NOT NULL,
    "status" INTEGER NOT NULL,
    "itemsTotal" INTEGER NOT NULL,
    "shippingFee" INTEGER NOT NULL,
    "extraShippingFee" INTEGER NOT NULL DEFAULT 0,
    "extraFeeNote" TEXT,
    "extraFeePaid" BOOLEAN NOT NULL DEFAULT true,
    "extraTransferLast5" TEXT,
    "extraTransferAt" TIMESTAMP(3),
    "total" INTEGER NOT NULL,
    "receiverName" TEXT NOT NULL,
    "receiverPhone" TEXT NOT NULL,
    "receiverEmail" TEXT NOT NULL,
    "shippingMethod" TEXT NOT NULL,
    "paymentMethod" TEXT NOT NULL DEFAULT 'transfer',
    "cvsStoreId" TEXT,
    "cvsStoreName" TEXT,
    "meetupNote" TEXT,
    "meetupDate" TIMESTAMP(3),
    "trackingNo" TEXT,
    "transferLast5" TEXT,
    "transferAt" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "shippedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "cancelReason" TEXT,
    "note" TEXT,
    "adminNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Order_orderNo_key" ON "Order"("orderNo");
CREATE INDEX IF NOT EXISTS "Order_userId_idx" ON "Order"("userId");
CREATE INDEX IF NOT EXISTS "Order_status_idx" ON "Order"("status");

CREATE TABLE IF NOT EXISTS "OrderItem" (
    "id" SERIAL NOT NULL,
    "orderId" INTEGER NOT NULL,
    "listingId" INTEGER,
    "modelId" INTEGER NOT NULL,
    "sourcePurchaseInfoId" INTEGER NOT NULL,
    "soldPurchaseInfoId" INTEGER,
    "previousStatus" INTEGER,
    "listingQuantityDelta" INTEGER NOT NULL DEFAULT 0,
    "title" TEXT NOT NULL,
    "unitPrice" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "image" TEXT,
    "imageType" TEXT,
    "meetupOnly" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "OrderItem_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "OrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "OrderItem_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "OrderItem_orderId_idx" ON "OrderItem"("orderId");
CREATE INDEX IF NOT EXISTS "OrderItem_listingId_idx" ON "OrderItem"("listingId");

CREATE TABLE IF NOT EXISTS "ShopPaymentInfo" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "bankCode" TEXT NOT NULL DEFAULT '',
    "bankName" TEXT NOT NULL DEFAULT '',
    "accountNo" TEXT NOT NULL DEFAULT '',
    "accountName" TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ShopPaymentInfo_pkey" PRIMARY KEY ("id")
);

-- 只經 server API（Prisma）存取，開啟 RLS 且不建 policy，擋掉 Supabase REST 直接讀寫（訂單含收件人個資、收款帳號）
ALTER TABLE "Order" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OrderItem" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ShopPaymentInfo" ENABLE ROW LEVEL SECURITY;
