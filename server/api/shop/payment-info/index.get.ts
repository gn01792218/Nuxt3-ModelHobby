import { prisma } from '@/server/utils/prisma'
import { setNoStore } from '@/server/utils/order'
import { normalizePaymentInfo } from '~/utils/shopPaymentInfo'

// 收款帳號（站長設定用）：買家只能在自己待匯款的訂單頁看到
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    return normalizePaymentInfo(await prisma.shopPaymentInfo.findUnique({ where: { id: 1 } }))
})
