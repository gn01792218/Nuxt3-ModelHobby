import { prisma } from '@/server/utils/prisma'
import { parseListingTemplateBody } from '@/server/utils/shopListing'

export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const data = parseListingTemplateBody(await readBody(event))
    return await prisma.listingTemplate.create({ data })
})
