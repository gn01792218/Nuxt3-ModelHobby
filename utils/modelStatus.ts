import { ModelStatus, type Model } from "~/types/model"
import type { PurchaseInfo } from "~/types/purchaseInfo"

// 狀態下拉選單選項
export const modelStatusOptions = Object.keys(ModelStatus)
  .filter(key => isNaN(Number(key)))
  .map(key => ({
    value: ModelStatus[key as keyof typeof ModelStatus],
    label: key
  }))

export function getStatusLabel(status: ModelStatus): string {
  return ModelStatus[status]
}

// 頁籤/統計分類：「未組裝」包含「未入庫」，其餘狀態完全相等才算
export function isStatusInGroup(status: ModelStatus, group: ModelStatus): boolean {
  if (group === ModelStatus.未組裝) return status <= ModelStatus.未組裝
  return status === group
}

export function isInStatus(purchaseInfo: PurchaseInfo, status: ModelStatus): boolean {
  return isStatusInGroup(purchaseInfo.status, status)
}

export function getPurchaseInfosByStatus(model: Model, status: ModelStatus): PurchaseInfo[] {
  return (model.purchase_infos ?? []).filter(info => isInStatus(info, status))
}

// 單一模型在某個狀態分類下的件數
export function getStatusAmount(model: Model, status: ModelStatus): number {
  return getPurchaseInfosByStatus(model, status).reduce((total, info) => total + info.amount, 0)
}

// 只保留該狀態分類件數大於 0 的模型
export function filterModelsByStatus(models: Model[], status: ModelStatus): Model[] {
  return models.filter(model => getStatusAmount(model, status) > 0)
}

export function sumStatusAmount(models: Model[], status: ModelStatus): number {
  return models.reduce((total, model) => total + getStatusAmount(model, status), 0)
}

export function sumTotalAmount(models: Model[]): number {
  return models.reduce(
    (total, model) => total + (model.purchase_infos ?? []).reduce((sum, info) => sum + info.amount, 0),
    0
  )
}

// 模型有購買資訊且全部都是指定狀態（完全相等）
export function isAllInStatus(model: Model, status: ModelStatus): boolean {
  const infos = model.purchase_infos ?? []
  return infos.length > 0 && infos.every(info => info.status === status)
}

// 依狀態列出件數（完全相等，不套用頁籤分類），用於顯示模型的狀態組成
export function getStatusAmounts(model: Model): { status: ModelStatus, label: string, amount: number }[] {
  return modelStatusOptions
    .map(({ value, label }) => ({
      status: value,
      label,
      amount: (model.purchase_infos ?? [])
        .filter(info => info.status === value)
        .reduce((total, info) => total + info.amount, 0)
    }))
    .filter(item => item.amount > 0)
}

// 頁籤卡片：列出該頁籤分類內各實際狀態的件數（例如未組裝頁籤會分開列出未入庫與未組裝）
export function getTabStatusAmounts(model: Model, tabStatus: ModelStatus) {
  return getStatusAmounts(model).filter(item => isStatusInGroup(item.status, tabStatus))
}

export function isValidModelStatus(status: unknown): status is ModelStatus {
  return typeof status === 'number' && Number.isInteger(status) && ModelStatus[status] !== undefined
}

// 拆分購買紀錄：拆出的數量必須是正整數，且小於原數量（原紀錄至少留 1 件）
export function isValidSplitAmount(totalAmount: number, splitAmount: number): boolean {
  return Number.isInteger(splitAmount) && splitAmount > 0 && splitAmount < totalAmount
}

// 拆分購買紀錄整體檢查：數量合法，且新狀態是合法狀態並與原紀錄不同
export function isValidSplit(origin: Pick<PurchaseInfo, 'amount' | 'status'>, splitAmount: number, newStatus: unknown): boolean {
  return isValidSplitAmount(origin.amount, splitAmount) && isValidModelStatus(newStatus) && newStatus !== origin.status
}
