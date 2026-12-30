import { requireUser, setNoStore } from '@/server/utils/order'
import { prisma } from '@/server/utils/prisma'
import { getPublicSiteSettings } from '@/server/utils/siteSetting'
import type { MemberProfileInput } from '~/types/member'
import { parseMemberProfileInput } from '~/utils/member'

// 會員修改自己的暱稱與簡介（限登入，userId 只取自 token，只能改自己的）；加頻率限制
export default defineEventHandler(async (event): Promise<MemberProfileInput> => {
    const user = await requireUser(event)
    setNoStore(event)
    enforceProfileUpdateRateLimit(event, user.id)
    //暱稱不能冒用網站名稱（讀不到網站設定時只檢查固定的保留字）；暱稱沒改時不重新檢查
    const [settings, current] = await Promise.all([
        getPublicSiteSettings().catch(() => null),
        prisma.profile.findUnique({ where: { userId: user.id }, select: { name: true } }),
    ])
    const siteNames = settings ? [settings.siteName, settings.shortName] : []
    const input = requireValidInput(parseMemberProfileInput(await readBody(event).catch(() => null), siteNames, current?.name ?? ''))
    const select = { name: true, bio: true } as const
    try {
        return await prisma.profile.upsert({ where: { userId: user.id }, create: { userId: user.id, ...input }, update: input, select })
    } catch (error) {
        //第一次儲存時同時送出兩次（兩個分頁、網路重送）：後到的會撞到 userId 唯一鍵，這時資料已存在，改成更新
        if ((error as { code?: string })?.code !== 'P2002') throw error
        return await prisma.profile.update({ where: { userId: user.id }, data: input, select })
    }
})
