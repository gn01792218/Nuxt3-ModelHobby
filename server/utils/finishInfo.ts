import { prisma } from '@/server/utils/prisma'
import { sanitizeDescriptionHtml } from '~/utils/sanitizeDescriptionHtml'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

const toStringArray = (value: unknown) => Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []

// 完成資訊新增/修改的欄位白名單：只接受這些欄位，前端送的 modelId、id 等一律忽略；描述 HTML 清洗
export function parseFinishInfoBody(body: any) {
    return {
        title: typeof body?.title === 'string' ? body.title : null,
        finished_date: body?.finished_date ? new Date(body.finished_date) : null,
        description: sanitizeDescriptionHtml(body?.description),
        process_imgs: toStringArray(body?.process_imgs),
        gallery: toStringArray(body?.gallery),
        purchaseInfoId: body?.purchaseInfoId == null || body?.purchaseInfoId === '' ? null : parsePositiveInt(body.purchaseInfoId) ?? -1,
    }
}

// 對應的購買紀錄必須屬於同一個模型，且沒有被其他完成資訊對應（一對一）
export async function assertPurchaseInfoLinkable(modelId: number, purchaseInfoId: number | null, finishInfoId?: number) {
    if (purchaseInfoId === null) return
    const purchaseInfo = purchaseInfoId > 0
        ? await prisma.purchaseInfo.findUnique({ where: { id: purchaseInfoId }, select: { modelId: true, finishInfo: { select: { id: true } } } })
        : null
    if (!purchaseInfo || purchaseInfo.modelId !== modelId) throw createError({ statusCode: 400, message: '對應的購買紀錄不屬於這個模型' })
    if (purchaseInfo.finishInfo && purchaseInfo.finishInfo.id !== finishInfoId) throw createError({ statusCode: 409, message: '這筆購買紀錄已經對應其他完成資訊' })
}
