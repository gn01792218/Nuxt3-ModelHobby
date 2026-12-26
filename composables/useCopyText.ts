// 複製文字到剪貼簿並跳提示（匯款資訊、聯絡訊息、優惠碼共用）；瀏覽器不允許時提示手動選取
export default function useCopyText() {
  const { sendToast } = useMyToast()

  // description：成功提示的說明（長訊息不要整段塞進提示）
  async function copyText(text: string, description?: string) {
    try {
      await navigator.clipboard.writeText(text)
      sendToast({ id: 'text-copied', title: '已複製', description, color: 'green', icon: 'i-heroicons-clipboard-document-check' })
    }
    catch {
      sendToast({ title: '無法複製，請手動選取', color: 'ochre', icon: 'i-heroicons-exclamation-triangle' })
    }
  }

  return { copyText }
}
