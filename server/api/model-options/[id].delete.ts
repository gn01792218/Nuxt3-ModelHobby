import { prisma } from '@/server/utils/prisma'
import { MODEL_OPTION_LABELS } from '~/utils/modelOption'

// owner：刪除選項；還有模型使用時擋下（409），要先把那些模型改成別的選項；回傳更新後的後台清單
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const option = await requireModelOption(event)
    const label = MODEL_OPTION_LABELS[option.kind]

    await prisma.$transaction(async (tx) => {
        //與新增、排序共用 advisory lock，排序中途不會有選項被刪
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('model-option'))`
        const used = await tx.myModel.count({ where: { [MODEL_OPTION_FIELDS[option.kind]]: option.name } })
        if (used > 0) throw createError({ statusCode: 409, message: `還有 ${used} 筆模型使用「${option.name}」，請先把它們改成其他${label}再刪除` })
        await tx.modelOption.deleteMany({ where: { id: option.id } })
    })
    return await loadModelOptionAdminData()
})
