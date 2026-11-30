import { prisma } from '@/server/utils/prisma'
import { normalizeContactInfo, validateContactInfo } from '~/utils/shopContactInfo'

// owner 設定賣家聯絡資訊（全站一筆）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const info = normalizeContactInfo(await readBody(event))
    const error = validateContactInfo(info)
    if (error) throw createError({ statusCode: 400, message: error })

    const saved = await prisma.shopContactInfo.upsert({
        where: { id: 1 },
        update: info,
        create: { id: 1, ...info },
    })
    return normalizeContactInfo(saved)
})
