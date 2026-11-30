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
