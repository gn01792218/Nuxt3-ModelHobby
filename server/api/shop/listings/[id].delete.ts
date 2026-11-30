import { prisma } from '@/server/utils/prisma'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 刪除商品：有訂單保留中的數量時不能刪除，避免訂單失去來源
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const id = parsePositiveInt(event.context.params?.id)
    if (!id) throw createError({ statusCode: 404, message: '找不到這個商品' })

    const { count } = await prisma.listing.deleteMany({ where: { id, reserved: 0 } })
    if (count === 0) throw createError({ statusCode: 409, message: '商品不存在或仍有訂單保留中的數量，無法刪除' })
    return { id }
})
