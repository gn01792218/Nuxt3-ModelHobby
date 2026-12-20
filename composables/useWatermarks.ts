import useWatermarkAPI from "~/composables/api/useWatermarkAPI"
import { StorageBucket } from "~/types/storage"
import type { Watermark } from "~/types/watermark"
import { isWatermarkLogoUrl, isWatermarkReady, toWatermark } from "~/utils/watermark"

// 同時載入的呼叫（例如同一張表單的製作圖片與完成圖片清單）共用同一個請求；只在瀏覽器端載入，不會跨 SSR 請求共用
let pending: Promise<void> | null = null

// 所有浮水印：各上傳表單與後台設定頁共用同一份，限 owner；設定頁異動後呼叫 setWatermarks 更新，其他地方不用重抓
export default () => {
  const watermarks = useState<Watermark[] | null>('watermarks', () => null)
  const { getWatermarks } = useWatermarkAPI()
  const { removeImageFromS3Storage } = useS3()

  function request() {
    const loading: Promise<void> = getWatermarks().then((saved) => {
      //被較新的請求取代時丟掉這次的結果
      if (saved && pending === loading) watermarks.value = saved.map(toWatermark)
    }).finally(() => { if (pending === loading) pending = null })
    pending = loading
    return loading
  }

  // force 為 true 時一定重新請求（不沿用進行中的請求，避免拿到較舊的資料）
  async function loadWatermarks(force = false) {
    if (force) return request()
    if (watermarks.value) return
    await (pending ?? request())
  }

  function setWatermarks(saved: Watermark[]) {
    watermarks.value = saved.map(toWatermark)
  }

  // 刪除不再使用的 Logo 檔（API 成功後才呼叫）；只刪浮水印 Logo 流程上傳的檔案，list 裡還有其他組用同一個網址時不刪
  function removeUnusedLogo(url: string, list: Watermark[]) {
    if (!url || !isWatermarkLogoUrl(url) || list.some(watermark => watermark.logoUrl === url)) return
    removeImageFromS3Storage({ bucketName: StorageBucket.images, url }).catch(() => null)
  }

  //內容可用（能拿來加浮水印）的浮水印，上傳表單的下拉選單只列這些
  const readyWatermarks = computed(() => (watermarks.value ?? []).filter(isWatermarkReady))
  const ready = computed(() => readyWatermarks.value.length > 0)

  return { watermarks, readyWatermarks, ready, loadWatermarks, setWatermarks, removeUnusedLogo }
}
