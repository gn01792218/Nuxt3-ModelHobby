import { prisma } from '@/server/utils/prisma'
import { setNoStore } from '@/server/utils/order'
import { listAdminKits } from '@/server/utils/digitalKit'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 站長：收回送錯的禮物（收禮者的組裝進度與公開展示頁一起刪除）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    const id = parsePositiveInt(getRouterParam(event, 'id'))
    if (!id) throw createError({ statusCode: 404, message: '找不到這份禮物，可能已被收回' })
    const { count } = await prisma.digitalKitGift.deleteMany({ where: { id } })
    if (!count) throw createError({ statusCode: 404, message: '找不到這份禮物，可能已被收回' })
    return await listAdminKits()
})
