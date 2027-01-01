import { prisma } from '@/server/utils/prisma'
import { LISTABLE_STATUSES } from '~/utils/shopListing'
import { sanitizeDescriptionHtml } from '~/utils/sanitizeDescriptionHtml'
import { isBlankRichText } from '~/utils/richText'

// 設定某個可上架狀態的商品狀況文字；內容空白時刪除該狀態的設定（買家頁不顯示商品狀況）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const status = Number(event.context.params?.status)
    if (!LISTABLE_STATUSES.includes(status)) throw createError({ statusCode: 400, message: '這個狀態不能上架，無法設定商品狀況' })

    const body = await readBody(event)
    const content = sanitizeDescriptionHtml(body?.content ?? '')
    if (isBlankRichText(content)) {
        await prisma.listingConditionText.deleteMany({ where: { status } })
        return { status, content: '' }
    }
    return await prisma.listingConditionText.upsert({
        where: { status },
        update: { content },
        create: { status, content },
    })
})
