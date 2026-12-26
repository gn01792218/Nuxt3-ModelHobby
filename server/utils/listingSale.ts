import type { Prisma } from '@prisma/client'
import { splitPurchaseInfo } from '@/server/utils/splitPurchaseInfo'
import { planSale } from '~/utils/shopSale'
import { ModelStatus } from '~/types/model'

type SaleListingRow = {
    id: number
    purchaseInfoId: number
    quantity: number
    reserved: number
    status: number
    purchaseInfo: { amount: number, status: number }
}

// 從商品記一筆賣出（手動賣出與訂單確認入帳共用）：部分賣出時拆一筆已賣出的購買紀錄、全部賣出時原紀錄改成已賣出，
// 商品數量同步扣掉、賣完改成已售完；releaseReserved 為這次賣出同時釋放的保留數量（訂單確認入帳時等於賣出件數）
// 需在 transaction 內呼叫；購買紀錄與商品都用條件式更新，資料在讀取後被改過就回 409
export async function applyListingSale(
    tx: Prisma.TransactionClient,
    listing: SaleListingRow,
    quantity: number,
    soldData: Prisma.PurchaseInfoUpdateInput,
    releaseReserved = 0,
) {
    const changed = () => createError({ statusCode: 409, message: '商品或購買紀錄剛被修改過，請重新整理後再試' })
    //售完判斷要扣掉這次釋放的保留數量，否則保留中的件數會被當成還沒賣
    const plan = planSale({ ...listing, reserved: listing.reserved - releaseReserved, status: listing.status }, quantity)

    let soldPurchaseInfoId = listing.purchaseInfoId
    if (plan.splitPurchaseInfo) {
        const { created } = await splitPurchaseInfo(tx, listing.purchaseInfoId, quantity, ModelStatus.已賣出, {
            amount: listing.purchaseInfo.amount,
            status: listing.purchaseInfo.status,
        })
        await tx.purchaseInfo.update({ where: { id: created.id }, data: soldData })
        soldPurchaseInfoId = created.id
    }
    else {
        const { count } = await tx.purchaseInfo.updateMany({
            where: { id: listing.purchaseInfoId, amount: listing.purchaseInfo.amount, status: listing.purchaseInfo.status },
            data: soldData as Prisma.PurchaseInfoUpdateManyMutationInput,
        })
        if (count === 0) throw changed()
    }

    const { count } = await tx.listing.updateMany({
        where: { id: listing.id, quantity: listing.quantity, reserved: listing.reserved, status: listing.status },
        data: { quantity: plan.listingQuantity, status: plan.listingStatus, reserved: { decrement: releaseReserved } },
    })
    if (count === 0) throw changed()

    return {
        soldPurchaseInfoId,
        previousStatus: listing.purchaseInfo.status,
        listingQuantityDelta: listing.quantity - plan.listingQuantity,
    }
}
