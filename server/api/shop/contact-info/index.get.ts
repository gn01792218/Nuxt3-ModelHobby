import { getRequestUser } from '@/server/utils/authUser'
import { prisma } from '@/server/utils/prisma'
import { normalizeContactInfo } from '~/utils/shopContactInfo'

// 賣家聯絡資訊：登入才能看，避免個資出現在公開頁面或被搜尋引擎收錄；未設定時欄位皆為空字串
export default defineEventHandler(async (event) => {
    const user = await getRequestUser(event)
    if (!user) throw createError({ statusCode: 401, message: '請先登入才能查看賣家聯絡資訊' })

    const info = await prisma.shopContactInfo.findUnique({ where: { id: 1 } })
    return normalizeContactInfo(info)
})
