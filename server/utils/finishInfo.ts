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

// 從購買紀錄這一側設定對應的完成資訊（finishInfoId 為 null 代表取消對應）：完成資訊必須同模型，且沒有對應其他購買紀錄（不默默搶走）
// 回傳對應後的完成資訊照片（上架商品沒有實拍照時用），取消對應回傳 null
export async function linkFinishInfoToPurchaseInfo(purchaseInfoId: number, finishInfoId: number | null) {
    const [purchaseInfo, finishInfo] = await prisma.$transaction([
        prisma.purchaseInfo.findUnique({ where: { id: purchaseInfoId }, select: { modelId: true } }),
        prisma.modelFinishInfo.findUnique({ where: { id: finishInfoId ?? 0 }, select: { modelId: true, purchaseInfoId: true } }),
    ])
    if (!purchaseInfo) throw createError({ statusCode: 404, message: '找不到這筆購買紀錄' })
    if (finishInfoId !== null) {
        if (!finishInfo || finishInfo.modelId !== purchaseInfo.modelId) throw createError({ statusCode: 400, message: '對應的完成資訊不屬於這個模型' })
        if (finishInfo.purchaseInfoId && finishInfo.purchaseInfoId !== purchaseInfoId) throw createError({ statusCode: 409, message: '這筆完成資訊已經對應其他購買紀錄' })
    }
    try {
        const [, linked] = await prisma.$transaction([
            prisma.modelFinishInfo.updateMany({
                where: { purchaseInfoId, ...(finishInfoId !== null ? { id: { not: finishInfoId } } : {}) },
                data: { purchaseInfoId: null },
            }),
            ...(finishInfoId !== null
                ? [prisma.modelFinishInfo.update({ where: { id: finishInfoId }, data: { purchaseInfoId }, select: { id: true, gallery: true } })]
                : []),
        ])
        return (linked as { id: number, gallery: string[] } | undefined) ?? null
    }
    catch (error: any) {
        //同時有其他請求搶先對應（唯一鍵衝突）
        if (error?.code === 'P2002') throw createError({ statusCode: 409, message: '這筆完成資訊已經對應其他購買紀錄' })
        throw error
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
