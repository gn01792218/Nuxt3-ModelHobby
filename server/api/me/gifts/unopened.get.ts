import { prisma } from '@/server/utils/prisma'
import { requireUser, setNoStore } from '@/server/utils/order'
import { listKits } from '@/server/kits'

// 會員：還沒拆封的禮物數（頭像選單的紅點用；userId 只取自 token），套件已下架的不算
export default defineEventHandler(async (event): Promise<{ count: number }> => {
    const user = await requireUser(event)
    setNoStore(event)
    const count = await prisma.digitalKitGift.count({
        where: { userId: user.id, openedAt: null, kitSlug: { in: listKits().map(kit => kit.slug) } },
    })
    return { count }
})
