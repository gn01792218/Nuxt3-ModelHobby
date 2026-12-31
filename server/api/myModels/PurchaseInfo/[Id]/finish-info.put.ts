import { linkFinishInfoToPurchaseInfo } from '@/server/utils/finishInfo'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 從購買紀錄設定對應的完成資訊（body.finishInfoId 為 null 代表取消對應）；回傳對應後的完成資訊（LinkedFinishInfo）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const purchaseInfoId = parsePositiveInt(event.context.params?.Id)
    if (!purchaseInfoId) throw createError({ statusCode: 404, message: '找不到這筆購買紀錄' })

    const body = await readBody(event)
    const finishInfoId = body?.finishInfoId == null ? null : parsePositiveInt(body.finishInfoId)
    if (body?.finishInfoId != null && !finishInfoId) throw createError({ statusCode: 400, message: '完成資訊格式不正確' })

    return { finishInfo: await linkFinishInfoToPurchaseInfo(purchaseInfoId, finishInfoId) }
})
