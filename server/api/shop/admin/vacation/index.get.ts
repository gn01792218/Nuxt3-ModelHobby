import { serverSupabaseUser } from '#supabase/server'
import { prisma } from '@/server/utils/prisma'
import { SITE_VACATION_SCOPE, toShopVacation } from '~/utils/shopVacation'
import { AWAITING_DELIVERY_ORDER_STATUSES, HOLDING_ORDER_STATUSES } from '~/utils/order'

// owner：休假設定（全站，以及登入者自己帳號的商店），關閉中的設定也帶出，讓站長保留之前填的內容
// 一併帶出待處理的訂單筆數（休假只擋新訂單，已成立的仍要處理），與設定一起用 $transaction 批次送出
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const user = await serverSupabaseUser(event)
    const [rows, unpaid, awaitingDelivery] = await prisma.$transaction([
        prisma.shopVacation.findMany({ where: { scope: { in: [SITE_VACATION_SCOPE, user!.id] } } }),
        prisma.order.count({ where: { status: { in: HOLDING_ORDER_STATUSES } } }),
        prisma.order.count({ where: { status: { in: AWAITING_DELIVERY_ORDER_STATUSES } } }),
    ])
    return {
        site: toShopVacation(rows.find(row => row.scope === SITE_VACATION_SCOPE)),
        mine: toShopVacation(rows.find(row => row.scope === user!.id)),
        pendingOrders: { unpaid, awaitingDelivery },
    }
})
