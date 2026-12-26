import type { Prisma, PrismaClient } from '@prisma/client'
import { prisma } from '@/server/utils/prisma'
import { getCachedPublicData } from '@/server/utils/publicCache'
import { DEFAULT_SHIPPING_FEE_TABLE, type ShippingFeeTable } from '~/data/shop'
import { parseStoredShippingFeeTable } from '~/utils/shippingFee'

// 超商運費級距表（全站一筆，id 固定為 1）的讀取：沒存過或資料不合法時用預設表
const SETTING_ID = 1

// 回傳 PrismaPromise，可放進 prisma.$transaction([...]) 跟其他讀取一起批次送出
export function findShippingFeeSetting(client: PrismaClient | Prisma.TransactionClient = prisma) {
    return client.shippingFeeSetting.findUnique({ where: { id: SETTING_ID } })
}

export function toShippingFeeTable(setting: { tiers: Prisma.JsonValue } | null): ShippingFeeTable {
    if (!setting) return DEFAULT_SHIPPING_FEE_TABLE
    const result = parseStoredShippingFeeTable(setting.tiers)
    if (result.error === undefined) return result.data
    console.error('[shippingFee] 資料庫的運費級距表不合法，改用預設表', result.error)
    return DEFAULT_SHIPPING_FEE_TABLE
}

// 計算訂單金額用：直接讀資料庫（不經快取），下單與優惠試算一律以最新費率為準
export async function loadShippingFeeTable(client: PrismaClient | Prisma.TransactionClient = prisma) {
    return toShippingFeeTable(await findShippingFeeSetting(client))
}

// 前台顯示用（運費表、購物車、結帳試算）：公開資料，走公開快取；寫入 /api/shop/shipping-fees 成功後會自動清除
export function getPublicShippingFeeTable() {
    return getCachedPublicData('shipping-fee-table', () => loadShippingFeeTable())
}

export async function saveShippingFeeTable(table: ShippingFeeTable) {
    const tiers = table as unknown as Prisma.InputJsonValue
    const saved = await prisma.shippingFeeSetting.upsert({
        where: { id: SETTING_ID },
        update: { tiers },
        create: { id: SETTING_ID, tiers },
    })
    return toShippingFeeTable(saved)
}
