import type { ModelFinishInfo } from "~/types/finishInfo"
import type { PurchaseInfo } from "~/types/purchaseInfo"

// 完成資訊與購買紀錄是一對多：對應記在購買紀錄的 finishInfoId 上（同一件完成作品的多件拆成多筆購買紀錄時，都對應同一筆完成資訊）
type FinishInfoLinkSource = { finishInfoId?: number | null, finishInfo?: { id: number } | null }

// 完成資訊顯示名稱：有標題用標題，否則依順序叫「塗裝 N」（跟展示頁一致）
export function getFinishInfoLabel(finishInfo: Pick<ModelFinishInfo, 'title'>, index: number): string {
  return finishInfo.title?.trim() || `塗裝${index + 1}`
}

// 購買紀錄對應的完成資訊 id：站長版購買紀錄帶 finishInfoId，商品 API 的購買紀錄帶 finishInfo 物件；沒對應回傳 null
export function getPurchaseInfoFinishInfoId(purchaseInfo: FinishInfoLinkSource): number | null {
  if (purchaseInfo.finishInfoId !== undefined) return purchaseInfo.finishInfoId
  return purchaseInfo.finishInfo?.id ?? null
}

// 依完成資訊 id 找出它與它在模型完成資訊中的順序（用來顯示名稱），找不到回傳 null
export function getLinkedFinishInfo<T extends Pick<ModelFinishInfo, 'id'>>(finishInfos: T[], finishInfoId: number | null | undefined): { finishInfo: T, index: number } | null {
  if (!finishInfoId) return null
  const index = finishInfos.findIndex(info => info.id === finishInfoId)
  return index >= 0 ? { finishInfo: finishInfos[index], index } : null
}

// 購買紀錄「對應完成資訊」下拉的選項：模型所有完成資訊都可選，名稱依完成資訊在模型中的順序
export function getFinishInfoOptions(finishInfos: Pick<ModelFinishInfo, 'id' | 'title'>[]): { id: number, label: string }[] {
  return finishInfos.map((info, index) => ({ id: info.id, label: getFinishInfoLabel(info, index) }))
}

// 對應到某筆完成資訊的購買紀錄 id（完成資訊表單的初始勾選）
export function getFinishInfoPurchaseInfoIds(purchaseInfos: Pick<PurchaseInfo, 'id' | 'finishInfoId'>[], finishInfoId: number): number[] {
  return purchaseInfos.filter(info => info.finishInfoId === finishInfoId).map(info => info.id)
}

// 完成資訊表單存檔後同步本地購買紀錄（原地修改，跟 server 的 syncFinishInfoPurchaseInfos 一致）：勾選的指向這筆完成資訊，原本對應它但沒勾的清空
export function applyFinishInfoPurchaseInfoIds(purchaseInfos: Pick<PurchaseInfo, 'id' | 'finishInfoId'>[], finishInfoId: number, purchaseInfoIds: number[]): void {
  for (const info of purchaseInfos) {
    if (purchaseInfoIds.includes(info.id)) info.finishInfoId = finishInfoId
    else if (info.finishInfoId === finishInfoId) info.finishInfoId = null
  }
}

// 上架商品是否要提醒「對應完成資訊」：沒有實拍照、這筆購買紀錄還沒對應完成資訊，且模型有完成資訊可選
export function shouldSuggestFinishInfoLink(hasListingImgs: boolean, linkedFinishInfoId: number | null, finishInfos: unknown[]): boolean {
  return !hasListingImgs && !linkedFinishInfoId && finishInfos.length > 0
}
