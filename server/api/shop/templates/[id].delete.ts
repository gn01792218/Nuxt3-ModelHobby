import { prisma } from '@/server/utils/prisma'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 刪除範本不影響已插入範本內容的商品描述（插入時是複製一份內容）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const id = parsePositiveInt(event.context.params?.id)
    const { count } = id ? await prisma.listingTemplate.deleteMany({ where: { id } }) : { count: 0 }
    if (count === 0) throw createError({ statusCode: 404, message: '找不到這個範本，可能已被刪除' })
    return { id }
})
