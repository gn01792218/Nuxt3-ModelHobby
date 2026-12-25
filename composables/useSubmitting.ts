import { ref } from 'vue'

// 表單送出中狀態：submit 執行期間 submitting 為 true（傳給 FormModal 的 busy，擋住關閉與放棄），重複呼叫直接忽略；成功、失敗或拋錯都會解除
export function useSubmitting(handler: () => unknown) {
  const submitting = ref(false)

  async function submit() {
    if (submitting.value) return
    submitting.value = true
    try {
      await handler()
    } finally {
      submitting.value = false
    }
  }

  return { submitting, submit }
}
