import type { Prisma } from '@prisma/client'
import { prisma } from '@/server/utils/prisma'
import { sanitizeDescriptionHtml } from '~/utils/sanitizeDescriptionHtml'
import { parsePositiveInt } from '~/utils/parsePositiveInt'
import { toYouTubeVideoIds } from '~/utils/youtube'
import { parseFinishInfoAuthor } from '~/utils/creator'
import { requireValidInput } from '@/server/utils/requireValidInput'

const toStringArray = (value: unknown) => Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []

// 對應的購買紀錄 id 清單：沒帶代表不更動對應；有帶就必須是正整數陣列（重複的去掉），否則回 400
function parsePurchaseInfoIds(value: unknown): number[] | undefined {
    if (value === undefined) return undefined
    const ids = Array.isArray(value) ? value.map(parsePositiveInt) : null
    if (!ids || ids.some(id => id === null)) throw createError({ statusCode: 400, message: '對應的購買紀錄格式不正確' })
    return [...new Set(ids as number[])]
}

// 完成資訊新增/修改的欄位白名單：只接受這些欄位，前端送的 modelId、id 等一律忽略；描述 HTML 清洗；作者頻道是否存在由 assertCreatorExists 檢查
// purchaseInfoIds 不是完成資訊本身的欄位，另外回傳，由 syncFinishInfoPurchaseInfos 寫到購買紀錄上
export function parseFinishInfoBody(body: any) {
    const author = requireValidInput(parseFinishInfoAuthor(body))
    return {
        data: {
            title: typeof body?.title === 'string' ? body.title : null,
            finished_date: body?.finished_date ? new Date(body.finished_date) : null,
            description: sanitizeDescriptionHtml(body?.description),
            process_imgs: toStringArray(body?.process_imgs),
            gallery: toStringArray(body?.gallery),
            videos: toYouTubeVideoIds(body?.videos),
            creatorId: author.creatorId,
            authorName: author.authorName,
        },
        purchaseInfoIds: parsePurchaseInfoIds(body?.purchaseInfoIds),
    }
}

// 對應的購買紀錄必須全部存在且屬於同一個模型（一對多，已對應其他完成資訊的會改對應到這筆）
export async function assertPurchaseInfosLinkable(modelId: number, purchaseInfoIds: number[] | undefined) {
    if (!purchaseInfoIds?.length) return
    const count = await prisma.purchaseInfo.count({ where: { id: { in: purchaseInfoIds }, modelId } })
    if (count !== purchaseInfoIds.length) throw createError({ statusCode: 400, message: '對應的購買紀錄不屬於這個模型' })
}

// 讓這筆完成資訊剛好對應 purchaseInfoIds 這些購買紀錄：原本對應但沒被選的清空，選到的指向它；需在 transaction 內呼叫
export async function syncFinishInfoPurchaseInfos(tx: Prisma.TransactionClient, finishInfoId: number, purchaseInfoIds: number[] | undefined) {
    if (purchaseInfoIds === undefined) return
    await tx.purchaseInfo.updateMany({
        where: { finishInfoId, id: { notIn: purchaseInfoIds } },
        data: { finishInfoId: null },
    })
    if (purchaseInfoIds.length) {
        await tx.purchaseInfo.updateMany({
            where: { id: { in: purchaseInfoIds } },
            data: { finishInfoId },
        })
    }
}

// 從購買紀錄這一側設定對應的完成資訊（finishInfoId 為 null 代表取消對應）：完成資訊必須同模型
// 回傳對應後的完成資訊照片與影片（上架商品沒有實拍照/影片時用），取消對應回傳 null
export async function linkFinishInfoToPurchaseInfo(purchaseInfoId: number, finishInfoId: number | null) {
    const [purchaseInfo, finishInfo] = await prisma.$transaction([
        prisma.purchaseInfo.findUnique({ where: { id: purchaseInfoId }, select: { modelId: true } }),
        prisma.modelFinishInfo.findUnique({ where: { id: finishInfoId ?? 0 }, select: { id: true, modelId: true, gallery: true, videos: true, creatorId: true, authorName: true } }),
    ])
    if (!purchaseInfo) throw createError({ statusCode: 404, message: '找不到這筆購買紀錄' })
    if (finishInfoId !== null && (!finishInfo || finishInfo.modelId !== purchaseInfo.modelId)) {
        throw createError({ statusCode: 400, message: '對應的完成資訊不屬於這個模型' })
    }
    //檢查後到更新前完成資訊被刪掉時外鍵會失敗（P2003），回 409 而不是 500
    const { count } = await prisma.purchaseInfo.updateMany({ where: { id: purchaseInfoId }, data: { finishInfoId } })
        .catch((error) => {
            if (error?.code === 'P2003') throw createError({ statusCode: 409, message: '對應的完成資訊剛被刪除，請重新整理後再試' })
            throw error
        })
    if (count === 0) throw createError({ statusCode: 404, message: '找不到這筆購買紀錄' })
    return finishInfo && finishInfoId !== null ? { id: finishInfo.id, gallery: finishInfo.gallery, videos: finishInfo.videos, creatorId: finishInfo.creatorId, authorName: finishInfo.authorName } : null
}
