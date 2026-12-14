// 全站「有未儲存修改的表單彈窗」登記處：FormModal 有修改時登記，換頁保護（plugins/unsaved-changes.client.ts）據此決定要不要確認
// 只在瀏覽器端使用（彈窗不會在 SSR 被修改），狀態放模組層級即可
const dirtyOwners = ref<symbol[]>([])
const pendingLeave = shallowRef<{ owner: symbol, resolve: (leave: boolean) => void } | null>(null)

export function useUnsavedChanges() {
  function setDirty(owner: symbol, dirty: boolean) {
    const registered = dirtyOwners.value.includes(owner)
    if (dirty && !registered) dirtyOwners.value = [...dirtyOwners.value, owner]
    if (!dirty && registered) dirtyOwners.value = dirtyOwners.value.filter(item => item !== owner)
  }

  const hasUnsaved = () => dirtyOwners.value.length > 0

  // 換頁前詢問：交給最先登記的彈窗顯示確認，回傳是否離開；已有詢問中的換頁時先取消前一個
  function requestLeave(): Promise<boolean> {
    pendingLeave.value?.resolve(false)
    const owner = dirtyOwners.value[0]
    if (!owner) return Promise.resolve(true)
    return new Promise((resolve) => {
      pendingLeave.value = { owner, resolve }
    })
  }

  // 彈窗回覆詢問結果
  function answerLeave(leave: boolean) {
    const pending = pendingLeave.value
    pendingLeave.value = null
    pending?.resolve(leave)
  }

  return { setDirty, hasUnsaved, requestLeave, answerLeave, pendingLeave: readonly(pendingLeave) }
}
