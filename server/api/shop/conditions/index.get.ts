import { prisma } from '@/server/utils/prisma'

// 賣場設定：owner 讀取各狀態的商品狀況文字
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    return await prisma.listingConditionText.findMany({ orderBy: { status: 'asc' } })
})
