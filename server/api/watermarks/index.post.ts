import { prisma } from '@/server/utils/prisma'
import { toWatermark, WATERMARK_MAX_COUNT } from '~/utils/watermark'

// 新增浮水印時鎖住的 advisory lock 編號（同一時間只有一個新增請求檢查數量與預設）
const WATERMARK_CREATE_LOCK = 70_001

// owner 新增浮水印；第一組自動設為預設
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const data = parseWatermarkBody(await readBody(event))
    //數量上限與「第一組設為預設」要在同一個交易內判斷，同時送出兩個新增（連點、兩個分頁）時才不會兩組都是預設或超過上限
    const created = await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(${WATERMARK_CREATE_LOCK})`
        const count = await tx.watermark.count()
        if (count >= WATERMARK_MAX_COUNT) throw createError({ statusCode: 400, message: `浮水印最多 ${WATERMARK_MAX_COUNT} 組` })
        return tx.watermark.create({ data: { ...data, isDefault: count === 0 } })
    }).catch(rethrowDuplicateName)
    return toWatermark(created)
})
