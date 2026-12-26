import type { Prisma } from '@prisma/client'
import { prisma } from '@/server/utils/prisma'
import { normalizePaymentInfo } from '~/utils/shopPaymentInfo'
import type { ShopPaymentInfo } from '~/types/order'

// 收款帳號（可存多組，同時最多一組使用中）：買家只讀得到使用中那組的匯款欄位，其餘帳號與站長自訂名稱只給站長（管理用的函式在 paymentAccountAdmin.ts）
export type PaymentDbClient = Prisma.TransactionClient | typeof prisma

// 收款帳號寫入（排他鎖）與下單（共享鎖）共用的 advisory lock 名稱
export const PAYMENT_ACCOUNT_LOCK_KEY = 'shop-payment-account'

// 下單時先取共享鎖再讀使用中帳號：收款帳號寫入（停用、切換）進行中會等它完成，不會在停用的同時成立看不到帳號的訂單；多筆下單彼此不互擋
export async function lockPaymentAccountsShared(tx: Prisma.TransactionClient) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock_shared(hashtext(${PAYMENT_ACCOUNT_LOCK_KEY}))`
}

// 買家用得到的欄位；給買家的查詢一律用這個 select，不帶出站長自訂名稱
export const paymentInfoSelect = { bankCode: true, bankName: true, accountNo: true, accountName: true } satisfies Prisma.ShopPaymentAccountSelect

// 使用中收款帳號的查詢（回傳 Prisma 查詢本身，可放進 prisma.$transaction([...]) 批次送出），結果用 normalizePaymentInfo 整理；
// 沒有使用中的帳號時整理成空白欄位（isPaymentInfoConfigured 為 false，結帳暫停）
export function findActivePaymentInfo(client: PaymentDbClient = prisma) {
    return client.shopPaymentAccount.findFirst({ where: { isActive: true }, orderBy: { id: 'asc' }, select: paymentInfoSelect })
}

export async function getActivePaymentInfo(client: PaymentDbClient = prisma): Promise<ShopPaymentInfo> {
    return normalizePaymentInfo(await findActivePaymentInfo(client))
}
