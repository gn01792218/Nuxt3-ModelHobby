// 後台模型頁（查看與編輯模型、購買紀錄、完成資訊）的路徑，限站長
export function getModelAdminPath(modelId: number): string {
  return `/User/MyModel/ModelDetail-${modelId}`
}
