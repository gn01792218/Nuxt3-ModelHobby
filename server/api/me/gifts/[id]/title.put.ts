import { prisma } from '@/server/utils/prisma'
import { requireUser, setNoStore } from '@/server/utils/order'
import { requireMyGift } from '@/server/utils/digitalKit'
import { parseKitGiftTitle } from '~/utils/digitalKit'

// 收禮者：幫自己的這份禮物取作品名稱（同一盒有好幾份時區分用；加頻率限制），空字串是清掉名稱
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    setNoStore(event)
    enforceKitTitleRateLimit(event, user.id)
    const { gift } = await requireMyGift(event, user)
    const body = await readBody(event).catch(() => null)
    const title = requireValidInput(parseKitGiftTitle(body?.title))
    //禮物在讀取後被收回時不會更新到任何資料，回 404 而不是 500
    const { count } = await prisma.digitalKitGift.updateMany({ where: { id: gift.id, userId: user.id }, data: { title } })
    if (!count) throw createError({ statusCode: 404, message: '找不到這份禮物，可能已被收回' })
    return { title }
})
