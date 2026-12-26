import { prisma } from '@/server/utils/prisma'
import { renameCouponScopeOption } from '@/server/utils/coupon'
import { normalizeModelOptionName } from '~/utils/modelOption'

// owner：選項改名，同一個交易裡把使用舊名稱的模型與優惠券適用範圍一併改成新名稱；回傳更新後的後台清單
// 取得選項鎖後才改，與刪除、模型寫入不會交錯；選項在讀取後被改過時回 409
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const option = await requireModelOption(event)
    const { name, error } = normalizeModelOptionName(option.kind, (await readBody(event))?.name)
    if (error !== undefined) throw createError({ statusCode: 400, message: error })
    if (name === option.name) return await loadModelOptionAdminData()

    const field = MODEL_OPTION_FIELDS[option.kind]
    try {
        await prisma.$transaction(async (tx) => {
            await lockModelOptions(tx)
            const { count } = await tx.modelOption.updateMany({ where: { id: option.id, name: option.name }, data: { name } })
            if (count === 0) throw createError({ statusCode: 409, message: '這個選項剛被修改過，請重新整理後再試' })
            await tx.myModel.updateMany({ where: { [field]: option.name }, data: { [field]: name } })
            await renameCouponScopeOption(tx, option.kind, option.name, name)
        }, MODEL_OPTION_TX_OPTIONS)
    }
    catch (e) {
        rethrowDuplicateOption(e, option.kind, name)
    }
    return await loadModelOptionAdminData()
})
