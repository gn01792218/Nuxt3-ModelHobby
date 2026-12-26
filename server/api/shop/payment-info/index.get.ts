import { prisma } from '@/server/utils/prisma'
import { pendingTransferOrderWhere, setNoStore } from '@/server/utils/order'
import { normalizePaymentInfo } from '~/utils/shopPaymentInfo'
import type { PaymentInfoSetting } from '~/types/order'

// 收款帳號（站長設定用）：買家只能在自己待匯款的訂單頁看到；附上待匯款訂單數，讓站長修改前知道會影響幾筆
export default defineEventHandler(async (event): Promise<PaymentInfoSetting> => {
    await requireOwner(event)
    setNoStore(event)
    const [info, pendingTransferOrders] = await prisma.$transaction([
        prisma.shopPaymentInfo.findUnique({ where: { id: 1 } }),
        prisma.order.count({ where: pendingTransferOrderWhere }),
    ])
    return { info: normalizePaymentInfo(info), pendingTransferOrders }
})
