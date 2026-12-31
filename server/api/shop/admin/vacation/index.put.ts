import { serverSupabaseUser } from '#supabase/server'
import { prisma } from '@/server/utils/prisma'
import { SITE_VACATION_SCOPE, parseVacationInput, toShopVacation } from '~/utils/shopVacation'

// owner：儲存休假設定；target 為 site（全站）或 mine（登入者自己帳號的商店，scope 一律取自 token，不信任前端傳的帳號）
// 路徑在 /api/shop 底下，成功後公開快取自動清除（公開商品與全站休假設定都會重新產生）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const body = await readBody(event)
    if (body?.target !== 'site' && body?.target !== 'mine') throw createError({ statusCode: 400, message: '休假設定對象不正確' })
    const input = requireValidInput(parseVacationInput(body?.vacation))
    const user = await serverSupabaseUser(event)
    const scope = body.target === 'site' ? SITE_VACATION_SCOPE : user!.id
    const data = {
        enabled: input.enabled,
        message: input.message,
        startsAt: input.startsAt ? new Date(input.startsAt) : null,
        endsAt: input.endsAt ? new Date(input.endsAt) : null,
        returnDate: input.returnDate ? new Date(input.returnDate) : null,
    }
    const saved = await prisma.shopVacation.upsert({ where: { scope }, update: data, create: { scope, ...data } })
    return toShopVacation(saved)
})
