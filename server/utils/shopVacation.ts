import type { Prisma } from '@prisma/client'
import { prisma } from '@/server/utils/prisma'
import { SITE_VACATION_SCOPE, toPublicVacation, toShopVacation, type ShopVacation } from '~/utils/shopVacation'

type VacationReader = Pick<Prisma.TransactionClient, 'shopVacation'>

// 全部休假設定（scope → 設定）；下單檢查在交易裡讀，傳入 tx
export async function loadVacations(client: VacationReader = prisma): Promise<Map<string, ShopVacation>> {
    return toVacationMap(await client.shopVacation.findMany())
}

// 公開商品 API 跟商品一起用 $transaction 批次送出
export function vacationsQuery() {
    return prisma.shopVacation.findMany()
}

export function toVacationMap(rows: { scope: string, enabled: boolean, message: string, startsAt: Date | null, endsAt: Date | null, returnDate: Date | null }[]): Map<string, ShopVacation> {
    return new Map(rows.map(row => [row.scope, toShopVacation(row)]))
}

// 賣家（模型建立者）的休假設定；沒有建立者的模型只受全站休假影響
export function findSellerVacation(vacations: Map<string, ShopVacation>, userId: string | null | undefined): ShopVacation | null {
    return userId ? vacations.get(userId) ?? null : null
}

// 公開商品帶上賣家開啟中的休假設定，並拿掉模型的建立者 userId（帳號識別碼不對外）
export function withSellerVacation<T extends { model: { userId: string | null } }>(listing: T, vacations: Map<string, ShopVacation>) {
    const { userId, ...model } = listing.model
    return { ...listing, model, sellerVacation: toPublicVacation(findSellerVacation(vacations, userId)) }
}

// 公開：全站休假設定（商店頁橫幅、商品頁、購物車用），只帶開啟中的設定，走公開快取；是否休假中由前端依日期判斷，排定的期間到了不用清快取
export function getPublicSiteVacation() {
    return getCachedPublicData('shop-vacation', async () => {
        const row = await prisma.shopVacation.findUnique({ where: { scope: SITE_VACATION_SCOPE } })
        return { site: toPublicVacation(toShopVacation(row)) }
    })
}
