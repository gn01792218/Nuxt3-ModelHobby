import { prisma } from '@/server/utils/prisma'
import { setNoStore } from '@/server/utils/order'
import { normalizePaymentInfo, validatePaymentInfo } from '~/utils/shopPaymentInfo'

// 站長設定收款帳號（全站一筆），全部留空即清除（清除後結帳頁暫停下單）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    const info = normalizePaymentInfo(await readBody(event))
    const error = validatePaymentInfo(info)
    if (error) throw createError({ statusCode: 400, message: error })
    const data = { ...info, accountNo: info.accountNo.replace(/[\s-]/g, '') }
    const saved = await prisma.shopPaymentInfo.upsert({ where: { id: 1 }, update: data, create: { id: 1, ...data } })
    return normalizePaymentInfo(saved)
})
