import { shouldConfirmLeave } from "~/utils/formState"

// 有未儲存修改的表單彈窗時：站內換頁（含手機的上一頁手勢）先由該彈窗確認，重新整理/關閉分頁跳瀏覽器內建的離開提示
export default defineNuxtPlugin(() => {
  const router = useRouter()
  const { hasUnsaved, requestLeave } = useUnsavedChanges()

  router.beforeEach((to, from) => {
    if (!shouldConfirmLeave(to.path, from.path, hasUnsaved())) return true
    return requestLeave()
  })

  window.addEventListener('beforeunload', (event) => {
    if (!hasUnsaved()) return
    event.preventDefault()
    event.returnValue = ''
  })
})
