import { prisma } from '@/server/utils/prisma'
import { parseListingTemplateBody } from '@/server/utils/shopListing'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const id = parsePositiveInt(event.context.params?.id)
    const data = parseListingTemplateBody(await readBody(event))
    const { count } = id ? await prisma.listingTemplate.updateMany({ where: { id }, data }) : { count: 0 }
    if (count === 0 || !id) throw createError({ statusCode: 404, message: '找不到這個範本，可能已被刪除' })
    return await prisma.listingTemplate.findUnique({ where: { id } })
})
