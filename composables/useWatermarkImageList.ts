import type { StorageBucket } from "~/types/storage"
import type { WatermarkPosition } from "~/types/watermark"
import { getR2ObjectKey, getWatermarkFileNameTitle, isWatermarkedImage } from "~/utils/watermark"

export interface WatermarkImageItem {
  key: string
  preview: string //新選的圖是 object URL，既有的圖是公開網址
  file?: File //新選的圖（已壓縮）
  url?: string //既有的圖（DB 路徑）
  watermark: boolean //預設不加
  position: WatermarkPosition | null //null 代表用後台設定的預設位置
}

export interface WatermarkImageListOption {
  bucket: StorageBucket
  fileNameTitle: string
}

export interface WatermarkImageUploadResult {
  urls: string[] //依畫面順序的最終圖片清單
  uploaded: string[] //這次上傳的新檔：儲存失敗時要刪掉
  replaced: string[] //被加浮水印版本取代的舊檔：儲存成功後才刪
}

// 可逐張加浮水印的圖片清單（新增/編輯表單共用）：新選的圖與既有的圖放在同一份清單，送出時依序合成、上傳
// 被移除的既有圖放在 removed，等呼叫端儲存成功後再刪 R2
export default function useWatermarkImageList(option: WatermarkImageListOption) {
  const { handleCompress } = useUploadImage()
  const { uploadMultipleImagesToS3, removeImageFromS3Storage } = useS3()
  const { getModelFinishImagePublicUrl } = useMyModelImg()
  const { setting, ready, loadSetting } = useWatermarkSetting()
  const { applyWatermark, fetchR2Original } = useWatermark()

  const items = ref<WatermarkImageItem[]>([])
  const removed = ref<string[]>([])
  const compressing = ref(false)
  let seq = 0

  function revoke(item: WatermarkImageItem) {
    if (item.file) URL.revokeObjectURL(item.preview)
  }

  function setExisting(urls: string[] | null | undefined) {
    items.value.forEach(revoke)
    items.value = (urls ?? []).map(url => ({ key: `url-${seq++}`, url, preview: getModelFinishImagePublicUrl(url), watermark: false, position: null }))
    removed.value = []
  }

  async function addFiles(files: FileList | File[] | null | undefined) {
    if (!files?.length) return
    compressing.value = true
    try {
      for (const original of Array.from(files)) {
        if (!original.type.startsWith('image/')) continue
        const file = await handleCompress(original)
        if (!file) continue
        items.value.push({ key: `file-${seq++}`, file, preview: URL.createObjectURL(file), watermark: false, position: null })
      }
    } finally {
      compressing.value = false
    }
  }

  function remove(index: number) {
    const [item] = items.value.splice(index, 1)
    if (!item) return
    revoke(item)
    if (item.url) removed.value.push(item.url)
  }

  // 新選的圖都能加；既有的圖要在 R2（舊版 Supabase 的圖取不回原檔）、檔名取得回原檔且還沒加過
  function canWatermark(item: WatermarkImageItem): boolean {
    if (item.file) return true
    return !!item.url && item.url.includes('cloudflare') && !!getR2ObjectKey(item.url) && !isWatermarkedImage(item.url)
  }

  function resolvePosition(item: WatermarkImageItem): WatermarkPosition | null {
    return item.position ?? setting.value?.position ?? null
  }

  async function uploadOne(source: Blob, watermarked: boolean, modelId: number): Promise<string> {
    const file = source instanceof File ? source : new File([source], 'watermarked', { type: source.type })
    const [url] = await uploadMultipleImagesToS3([file], {
      bucketName: option.bucket,
      modelId,
      fileNameTitle: getWatermarkFileNameTitle(option.fileNameTitle, watermarked),
    })
    if (!url) throw new Error('圖片上傳失敗')
    return url
  }

  // 依序上傳（Cloudflare 不能同時處理太多請求）；中途失敗時刪掉已上傳的新檔再拋出錯誤，清單內容不變、可直接重試
  async function upload(modelId: number): Promise<WatermarkImageUploadResult> {
    const result: WatermarkImageUploadResult = { urls: [], uploaded: [], replaced: [] }
    const needsWatermark = items.value.some(item => item.watermark && canWatermark(item))
    if (needsWatermark) await loadSetting()
    const currentSetting = setting.value
    if (needsWatermark && !ready.value) throw new Error('尚未設定浮水印內容')
    try {
      for (const item of items.value) {
        const watermark = item.watermark && canWatermark(item)
        const position = resolvePosition(item)
        if (item.file) {
          const source = watermark ? await applyWatermark(item.file, currentSetting!, position!) : item.file
          const url = await uploadOne(source, watermark, modelId)
          result.uploaded.push(url)
          result.urls.push(url)
        } else if (item.url && watermark) {
          const original = await fetchR2Original(option.bucket, item.url)
          if (!original) throw new Error('取回原圖失敗')
          const url = await uploadOne(await applyWatermark(original, currentSetting!, position!), true, modelId)
          result.uploaded.push(url)
          result.urls.push(url)
          result.replaced.push(item.url)
        } else if (item.url) {
          result.urls.push(item.url)
        }
      }
    } catch (error) {
      await removeUrls(result.uploaded)
      throw error
    }
    return result
  }

  async function removeUrls(urls: string[]) {
    for (const url of urls) {
      await removeImageFromS3Storage({ bucketName: option.bucket, url }).catch(() => null)
    }
  }

  // 儲存失敗：刪掉這次上傳的新檔，清單內容不變
  async function discard(result: WatermarkImageUploadResult) {
    await removeUrls(result.uploaded)
  }

  // 儲存成功：刪掉被移除與被浮水印版本取代的舊檔，清單改為已儲存的圖片
  async function commit(result: WatermarkImageUploadResult) {
    const obsolete = [...removed.value, ...result.replaced]
    setExisting(result.urls)
    await removeUrls(obsolete)
  }

  function reset() {
    items.value.forEach(revoke)
    items.value = []
    removed.value = []
  }

  // 給 useFormDirty 比對用：圖片順序、新增/移除與浮水印選項
  const dirtyState = computed(() => items.value.map(item => [item.url ?? item.key, item.watermark, item.position]))

  onBeforeUnmount(reset)

  return {
    items,
    removed,
    compressing,
    setting,
    ready,
    loadSetting,
    setExisting,
    addFiles,
    remove,
    reset,
    canWatermark,
    resolvePosition,
    upload,
    discard,
    commit,
    dirtyState,
  }
}

export type WatermarkImageList = ReturnType<typeof useWatermarkImageList>

// 多個清單一起上傳（例如製作圖片與完成圖片）：任何一個失敗就刪掉全部已上傳的新檔再拋出錯誤
export async function uploadWatermarkImageLists(lists: WatermarkImageList[], modelId: number): Promise<WatermarkImageUploadResult[]> {
  const results: WatermarkImageUploadResult[] = []
  try {
    for (const list of lists) results.push(await list.upload(modelId))
  } catch (error) {
    await Promise.all(results.map((result, index) => lists[index].discard(result)))
    throw error
  }
  return results
}
