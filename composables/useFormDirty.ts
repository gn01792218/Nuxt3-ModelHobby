import { serializeFormState } from "~/utils/formState"

// 表單有沒有改過：表單帶入初始資料後呼叫 markClean 記下快照，之後與目前狀態比較；關閉時 reset
// getState 只放使用者會改的欄位，圖片用數量等輕量值表示，不要放預覽圖的 data URL（每次輸入都會重新序列化）
export function useFormDirty(getState: () => unknown) {
  const snapshot = ref<string | null>(null)
  const isDirty = computed(() => snapshot.value !== null && serializeFormState(getState()) !== snapshot.value)

  function markClean() {
    snapshot.value = serializeFormState(getState())
  }
  function reset() {
    snapshot.value = null
  }

  return { isDirty, markClean, reset }
}
