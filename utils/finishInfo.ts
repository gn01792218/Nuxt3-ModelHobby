import type { ModelFinishInfo } from "~/types/finishInfo"
import type { PurchaseInfo } from "~/types/purchaseInfo"

type FinishInfoLink = Pick<ModelFinishInfo, 'id' | 'purchaseInfoId'>

// 完成資訊顯示名稱：有標題用標題，否則依順序叫「塗裝 N」（跟展示頁一致）
export function getFinishInfoLabel(finishInfo: Pick<ModelFinishInfo, 'title'>, index: number): string {
  return finishInfo.title?.trim() || `塗裝${index + 1}`
}

// 某筆購買紀錄對應的完成資訊（一對一），回傳完成資訊與它在模型完成資訊中的順序，找不到回傳 null
export function getLinkedFinishInfo<T extends FinishInfoLink>(finishInfos: T[], purchaseInfoId: number): { finishInfo: T, index: number } | null {
  const index = finishInfos.findIndex(info => info.purchaseInfoId === purchaseInfoId)
  return index >= 0 ? { finishInfo: finishInfos[index], index } : null
}

// 購買紀錄可對應的完成資訊選項：排除已被其他購買紀錄對應的（一對一），目前對應這筆的仍可選；名稱依完成資訊在模型中的順序
export function getLinkableFinishInfos(
  finishInfos: (FinishInfoLink & Pick<ModelFinishInfo, 'title'>)[],
  purchaseInfoId: number
): { id: number, label: string }[] {
  return finishInfos
    .map((info, index) => ({ info, label: getFinishInfoLabel(info, index) }))
    .filter(({ info }) => !info.purchaseInfoId || info.purchaseInfoId === purchaseInfoId)
    .map(({ info, label }) => ({ id: info.id, label }))
}

// 上架商品是否要提醒「對應完成資訊」：沒有實拍照、這筆購買紀錄還沒對應完成資訊，且模型有尚未對應任何購買紀錄的完成資訊可選
export function shouldSuggestFinishInfoLink(hasListingImgs: boolean, purchaseInfoId: number, finishInfos: FinishInfoLink[]): boolean {
  if (hasListingImgs) return false
  if (finishInfos.some(info => info.purchaseInfoId === purchaseInfoId)) return false
  return finishInfos.some(info => !info.purchaseInfoId)
}

// 從購買紀錄改對應後同步本地資料（原地修改）：原本對應這筆購買紀錄的清空，選的完成資訊指向它；finishInfoId 為 null 代表取消對應
export function applyFinishInfoLink(finishInfos: FinishInfoLink[], purchaseInfoId: number, finishInfoId: number | null): void {
  for (const info of finishInfos) {
    if (info.id === finishInfoId) info.purchaseInfoId = purchaseInfoId
    else if (info.purchaseInfoId === purchaseInfoId) info.purchaseInfoId = null
  }
}

// 完成資訊表單可選的購買紀錄：排除已被其他完成資訊對應的（一對一），目前這筆完成資訊自己對應的仍可選
export function getLinkablePurchaseInfos<T extends Pick<PurchaseInfo, 'id'>>(
  purchaseInfos: T[],
  finishInfos: FinishInfoLink[],
  currentFinishInfoId?: number | null
): T[] {
  const taken = new Set(
    finishInfos
      .filter(info => info.id !== currentFinishInfoId && info.purchaseInfoId)
      .map(info => info.purchaseInfoId)
  )
  return purchaseInfos.filter(info => !taken.has(info.id))
}
