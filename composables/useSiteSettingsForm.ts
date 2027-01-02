import type { Ref } from 'vue'
import useSiteSettingsAPI from './api/useSiteSettingsAPI'
import { parseSiteSettingsInput, type SiteImageKind, type SiteSettings } from '~/utils/siteSetting'

export const SITE_IMAGE_FIELDS: Record<SiteImageKind, 'logoUrl' | 'faviconUrl' | 'ogImageUrl' | 'coinImageUrl'> = {
  logo: 'logoUrl',
  favicon: 'faviconUrl',
  og: 'ogImageUrl',
  coin: 'coinImageUrl',
}

export interface PendingSiteImage {
  file: File
  preview: string //本機預覽（object URL）
}

// 網站設定各編輯彈窗共用：打開時讀最新設定、編輯複本，儲存時先上傳新選的圖再整筆送出（只改這個彈窗的欄位，其他欄位沿用最新設定）
// 圖片按儲存才上傳；儲存失敗刪掉剛上傳的圖，換掉的舊圖由 server 在儲存成功後刪除
// pick 從設定挑出表單欄位；表單欄位跟設定欄位不同時（例如日期）用 toPatch 轉回設定欄位
export function useSiteSettingsForm<T extends object>(isOpen: Ref<boolean>, pick: (settings: SiteSettings) => T, options?: { toPatch?: (form: T) => Partial<SiteSettings>, successTitle?: string }) {
  const { getSiteSettings, saveSiteSettings, uploadSiteImage, deleteUnusedSiteImages } = useSiteSettingsAPI()
  const { setSiteSettings, toSiteImageSrc } = useSiteSettings()
  const { sendToast } = useMyToast()

  const base = ref<SiteSettings | null>(null)
  const form = ref({}) as Ref<T>
  const pendingImages = ref<Partial<Record<SiteImageKind, PendingSiteImage>>>({})
  const loadFailed = ref(false)
  const errorMessage = ref('')
  // 圖片只用「有沒有選新檔」判斷是否修改，不把檔案內容放進快照
  const { isDirty, markClean, reset } = useFormDirty(() => ({ form: form.value, pending: Object.keys(pendingImages.value) }))

  function clearPending() {
    for (const image of Object.values(pendingImages.value)) if (image) URL.revokeObjectURL(image.preview)
    pendingImages.value = {}
  }

  watch(isOpen, async (open) => {
    clearPending()
    reset()
    if (!open) return
    errorMessage.value = ''
    loadFailed.value = false
    base.value = null
    const current = await getSiteSettings()
    //載入失敗時不能用預設值當初始值，否則直接儲存會把原本的設定蓋掉
    if (!current) {
      loadFailed.value = true
      errorMessage.value = '目前的設定載入失敗，請關閉後再試一次'
      return
    }
    base.value = current
    form.value = pick(current)
    markClean()
  }, { immediate: true })
  onBeforeUnmount(clearPending)

  function setImage(kind: SiteImageKind, file: File) {
    const old = pendingImages.value[kind]
    if (old) URL.revokeObjectURL(old.preview)
    pendingImages.value = { ...pendingImages.value, [kind]: { file, preview: URL.createObjectURL(file) } }
  }

  // 移除圖片：取消剛選的檔案，並清掉目前的網址（儲存後改用預設）
  function removeImage(kind: SiteImageKind) {
    const old = pendingImages.value[kind]
    if (old) URL.revokeObjectURL(old.preview)
    const { [kind]: _, ...rest } = pendingImages.value
    pendingImages.value = rest
    ;(form.value as Record<string, unknown>)[SITE_IMAGE_FIELDS[kind]] = ''
  }

  // 畫面顯示用：剛選的檔案優先，其次是目前的網址
  function imageSrc(kind: SiteImageKind): string {
    return pendingImages.value[kind]?.preview ?? toSiteImageSrc(((form.value as Record<string, unknown>)[SITE_IMAGE_FIELDS[kind]] as string | undefined) ?? '')
  }

  const { submitting, submit } = useSubmitting(async () => {
    if (!base.value) return
    // 先用目前的網址檢查文字欄位，有錯就不上傳圖片
    const checked = parseSiteSettingsInput({ ...base.value, ...(options?.toPatch ? options.toPatch(form.value) : form.value) })
    errorMessage.value = checked.error ?? ''
    if (checked.error !== undefined) return

    const uploaded: string[] = []
    const payload = { ...checked.data }
    for (const [kind, image] of Object.entries(pendingImages.value) as [SiteImageKind, PendingSiteImage][]) {
      const url = await uploadSiteImage(kind, image.file, image.file.name)
      if (!url) {
        await deleteUnusedSiteImages(uploaded)
        return
      }
      uploaded.push(url)
      payload[SITE_IMAGE_FIELDS[kind]] = url
    }
    const saved = await saveSiteSettings(payload)
    if (!saved) {
      await deleteUnusedSiteImages(uploaded)
      return
    }
    setSiteSettings(saved)
    sendToast({ title: options?.successTitle ?? '已儲存網站設定', color: 'green', icon: 'i-heroicons-information-circle' })
    isOpen.value = false
  })

  return { form, base, pendingImages, loadFailed, errorMessage, isDirty, submitting, submit, setImage, removeImage, imageSrc }
}
