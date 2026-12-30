import { requireUser, setNoStore } from '@/server/utils/order'
import { prisma } from '@/server/utils/prisma'
import type { MemberProfileInput } from '~/types/member'

// 會員自己的暱稱與簡介（限登入，userId 只取自 token）；沒設定過回空字串
export default defineEventHandler(async (event): Promise<MemberProfileInput> => {
    const user = await requireUser(event)
    setNoStore(event)
    const profile = await prisma.profile.findUnique({ where: { userId: user.id }, select: { name: true, bio: true } })
    return { name: profile?.name ?? '', bio: profile?.bio ?? '' }
})
