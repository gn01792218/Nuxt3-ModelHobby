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
    await prisma.digitalKitGift.update({ where: { id: gift.id }, data: { title } })
    return { title }
})
