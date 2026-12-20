import useWatermarkAPI from "~/composables/api/useWatermarkAPI"
import { StorageBucket } from "~/types/storage"
import { WatermarkMode, type WatermarkPosition, type WatermarkSetting } from "~/types/watermark"
import { getR2ObjectKey } from "~/utils/watermark"
import { createTextMark, loadImageElement, renderWatermarkedBlob, type WatermarkMark } from "~/utils/watermarkCanvas"

// 浮水印素材快取：同一份設定只產生/下載一次；匯出用的 Logo 要走 server 取回（跨網域圖片畫進 canvas 後無法匯出），預覽直接用公開網址
const markCache = new Map<string, Promise<WatermarkMark | null>>()

export default () => {
  const { getR2ObjectBlob } = useWatermarkAPI()
  const { getModelImagePublicUrl } = useS3()

  async function loadR2Image(bucket: StorageBucket, url: string): Promise<HTMLImageElement | null> {
    const blob = await fetchR2Original(bucket, url)
    if (!blob) return null
    const objectUrl = URL.createObjectURL(blob)
    //Logo 會被快取重複使用，載入後就不需要 object URL
    return loadImageElement(objectUrl).finally(() => URL.revokeObjectURL(objectUrl))
  }

  // 取得浮水印素材；forExport 為 true 時保證可以匯出（實際合成用），否則只供畫面預覽
  function getMark(setting: WatermarkSetting, forExport: boolean): Promise<WatermarkMark | null> {
    if (setting.mode === WatermarkMode.Text) return Promise.resolve(createTextMark(setting))
    if (!setting.logoUrl) return Promise.resolve(null)
    const key = `${setting.logoUrl}|${forExport}`
    if (!markCache.has(key)) {
      const loading = forExport
        ? loadR2Image(StorageBucket.images, setting.logoUrl)
        : loadImageElement(getModelImagePublicUrl(setting.logoUrl))
      //失敗時不留在快取，下次重試
      markCache.set(key, loading.catch(() => null).then((mark) => {
        if (!mark) markCache.delete(key)
        return mark
      }))
    }
    return markCache.get(key)!
  }

  // 從 R2 取回圖片原檔（只接受單層檔名），失敗回傳 null
  async function fetchR2Original(bucket: StorageBucket, url: string): Promise<Blob | null> {
    const fileName = getR2ObjectKey(url)
    if (!fileName) return null
    return getR2ObjectBlob(bucket, fileName)
  }

  async function applyWatermark(source: Blob, setting: WatermarkSetting, position: WatermarkPosition): Promise<Blob> {
    const mark = await getMark(setting, true)
    if (!mark) throw new Error('浮水印素材載入失敗')
    return renderWatermarkedBlob(source, mark, setting, position)
  }

  return { getMark, applyWatermark, fetchR2Original }
}
