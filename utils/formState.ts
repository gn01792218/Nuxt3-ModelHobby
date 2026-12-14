// 表單狀態轉成可比較的字串，用來判斷開啟後有沒有改過（useFormDirty）
// 數字與數字字串視為相同（數字欄位輸入後會變字串）、空字串與 null/undefined 視為相同；檔案只比檔名與大小
export function serializeFormState(state: unknown): string {
  return JSON.stringify(state, (_key, value) => {
    if (value === '' || value === undefined) return null
    if (typeof value === 'number') return String(value)
    if (typeof File !== 'undefined' && value instanceof File) return { name: value.name, size: value.size }
    if (typeof FileList !== 'undefined' && value instanceof FileList) return Array.from(value)
    return value
  }) ?? 'null'
}

// 換頁時要不要先確認放棄未儲存的修改：只改網址參數（例如分頁、篩選同步到網址）不算離開
export function shouldConfirmLeave(toPath: string, fromPath: string, hasUnsaved: boolean): boolean {
  return hasUnsaved && toPath !== fromPath
}
