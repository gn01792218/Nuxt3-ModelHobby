import { prisma } from '@/server/utils/prisma'

export default defineEventHandler(async (event) => {
    await requireOwner(event)
    return await prisma.listingTemplate.findMany({ orderBy: { createdAt: 'asc' } })
})
