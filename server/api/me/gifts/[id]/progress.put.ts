import { prisma } from '@/server/utils/prisma'
import { requireUser, setNoStore } from '@/server/utils/order'
import { requireMyGift } from '@/server/utils/digitalKit'
import { isKitComplete, parseKitProgress } from '~/utils/digitalKit'

// 收禮者：自動儲存組裝進度（只能存自己的禮物、加頻率限制）；進度依套件規則檢查整理後才存
// 第一次全部裝完時記下完成時間；沒有全部裝上（例如重組）時關閉公開展示頁
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    setNoStore(event)
    enforceKitProgressRateLimit(event, user.id)
    const { gift, kit } = await requireMyGift(event, user)
    const body = await readBody(event).catch(() => null)
    const progress = requireValidInput(parseKitProgress(body?.progress, kit))
    const complete = isKitComplete(kit, progress.assembled)
    const updated = await prisma.digitalKitGift.update({
        where: { id: gift.id },
        data: {
            progress: progress as object,
            ...(complete && !gift.completedAt ? { completedAt: new Date() } : {}),
            ...(!complete && gift.shareToken ? { shareToken: null } : {}),
        },
        select: { completedAt: true, shareToken: true },
    })
    return { progress, completedAt: updated.completedAt?.toISOString() ?? null, shareToken: updated.shareToken }
})
