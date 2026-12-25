import { prisma } from '@/server/utils/prisma'
import { MODEL_OPTION_LABELS } from '~/utils/modelOption'

// owner：刪除選項；還有模型使用時擋下（409），要先把那些模型改成別的選項；回傳更新後的後台清單
// 取得選項鎖後重新讀取選項，用最新的名稱計算使用數（避免剛被改名時用舊名稱算成 0）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const option = await requireModelOption(event)
    const label = MODEL_OPTION_LABELS[option.kind]

    await prisma.$transaction(async (tx) => {
        await lockModelOptions(tx)
        const latest = await tx.modelOption.findUnique({ where: { id: option.id } })
        if (!latest) throw createError({ statusCode: 404, message: '找不到這個選項，可能已被刪除' })
        const used = await tx.myModel.count({ where: { [MODEL_OPTION_FIELDS[option.kind]]: latest.name } })
        if (used > 0) throw createError({ statusCode: 409, message: `還有 ${used} 筆模型使用「${latest.name}」，請先把它們改成其他${label}再刪除` })
        await tx.modelOption.delete({ where: { id: latest.id } })
    }, MODEL_OPTION_TX_OPTIONS).catch(rethrowTransactionBusy)
    return await loadModelOptionAdminData()
})
