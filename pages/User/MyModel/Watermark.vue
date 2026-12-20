<template>
    <main class="space-y-6">
        <section>
            <SectionTitle title="浮水印設定" icon="i-heroicons-sparkles" />
            <ul class="mb-4 list-disc space-y-1 pl-5 text-sm text-steel-300">
                <li>上傳完成圖片、製作圖片、商品實拍照時，可逐張勾選「加浮水印」並選擇位置（預設不加）。</li>
                <li>浮水印在上傳時就合成進圖片，之後修改這裡的樣式不會改變已上傳的圖片。</li>
                <li>編輯時沒加過浮水印的舊圖也能補加，會存成新的圖片並在儲存後刪掉舊圖。</li>
            </ul>
        </section>

        <p v-if="loading" class="py-8 text-center text-steel-300">載入中…</p>
        <div v-else class="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section class="space-y-4">
                <MyFormGroup label="浮水印內容">
                    <div class="flex gap-2">
                        <ToggleChip :active="draft.mode === WatermarkMode.Text" :aria-pressed="draft.mode === WatermarkMode.Text" @click="draft.mode = WatermarkMode.Text">文字</ToggleChip>
                        <ToggleChip :active="draft.mode === WatermarkMode.Logo" :aria-pressed="draft.mode === WatermarkMode.Logo" @click="draft.mode = WatermarkMode.Logo">Logo 圖片</ToggleChip>
                    </div>
                </MyFormGroup>

                <template v-if="draft.mode === WatermarkMode.Text">
                    <MyFormGroup :label="`文字（最多 ${WATERMARK_TEXT_MAX_LENGTH} 字）`">
                        <MyInput v-model="draft.text" placeholder="例如 © 網站名稱" :maxlength="WATERMARK_TEXT_MAX_LENGTH" />
                    </MyFormGroup>
                    <div class="flex flex-wrap items-end gap-4">
                        <MyFormGroup label="顏色">
                            <input v-model="draft.textColor" type="color" class="h-9 w-14 cursor-pointer rounded bg-transparent" aria-label="文字顏色">
                        </MyFormGroup>
                        <MyFormGroup label="字型">
                            <MySelect v-model="draft.fontFamily" :options="fontOptions" option-attribute="label" value-attribute="value" />
                        </MyFormGroup>
                        <UCheckbox v-model="draft.fontBold" label="粗體" class="pb-2" />
                    </div>
                </template>
                <MyFormGroup v-else label="Logo（建議用透明底 PNG，會自動壓縮成 2MB 以內的 WebP）">
                    <input type="file" accept="image/png,image/webp,image/jpeg" :disabled="compressingLogo" @change="handleSelectLogo">
                    <p v-if="compressingLogo" class="mt-1 text-xs text-steel-300">Logo 壓縮中…</p>
                    <div v-if="logoPreviewSrc" class="mt-2 flex items-center gap-3">
                        <img :src="logoPreviewSrc" alt="Logo 預覽" class="max-h-16 max-w-[10rem] rounded bg-steel-700 p-1">
                        <UButton size="xs" color="red" variant="outline" label="移除 Logo" @click="removeLogo" />
                    </div>
                </MyFormGroup>

                <UCheckbox v-model="draft.tile" label="平鋪重複整張圖片" />
                <MyFormGroup v-if="!draft.tile" label="預設位置（上傳時每張圖可另外選）">
                    <WatermarkPositionPicker v-model="draft.position" label="預設位置" />
                </MyFormGroup>

                <WatermarkRangeField v-model="draft.scale" label="大小（占圖片寬度）" unit="%" :range="WATERMARK_RANGES.scale" />
                <WatermarkRangeField v-model="draft.opacity" label="不透明度" unit="%" :range="WATERMARK_RANGES.opacity" />
                <WatermarkRangeField v-model="draft.rotation" label="旋轉" unit="°" :range="WATERMARK_RANGES.rotation" />
                <WatermarkRangeField v-if="draft.tile" v-model="draft.tileGap" label="平鋪間距（占浮水印大小）" unit="%" :range="WATERMARK_RANGES.tileGap" />
                <WatermarkRangeField v-else v-model="draft.margin" label="邊距（占圖片短邊）" unit="%" :range="WATERMARK_RANGES.margin" />

                <div class="flex flex-wrap items-center gap-3 pt-2">
                    <UButton color="primary" label="儲存" :loading="saving" :disabled="!isDirty || compressingLogo" @click="save" />
                    <UButton color="gray" variant="outline" label="還原" :disabled="!isDirty || saving" @click="restore" />
                    <p v-if="!isWatermarkReady(draft) && !logoFile" class="text-sm text-acent-300">{{ draft.mode === WatermarkMode.Text ? '尚未輸入文字' : '尚未上傳 Logo' }}，上傳圖片時還不能加浮水印</p>
                </div>
            </section>

            <section class="space-y-2 lg:sticky lg:top-24 lg:self-start">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <h2 class="font-bold text-steel-100">預覽</h2>
                    <label class="cursor-pointer text-sm text-acent-300 underline">
                        換一張預覽圖
                        <input type="file" accept="image/*" class="sr-only" @change="handleSelectSample">
                    </label>
                </div>
                <WatermarkPreviewCanvas
                    v-if="sampleSrc"
                    :src="sampleSrc"
                    :setting="draft"
                    :position="draft.position"
                    :logo-src="logoObjectUrl || undefined"
                    :max-width="960"
                    class="overflow-hidden rounded"
                />
                <p class="text-xs text-steel-300">預覽圖只在這台裝置上顯示，不會上傳。</p>
            </section>
        </div>
    </main>
</template>

<script setup lang="ts">
import useWatermarkAPI from '~/composables/api/useWatermarkAPI'
import { StorageBucket } from '~/types/storage'
import { WatermarkFont, WatermarkMode, type WatermarkSetting } from '~/types/watermark'
import { DEFAULT_WATERMARK_SETTING, isWatermarkReady, normalizeWatermarkSetting, WATERMARK_RANGES, WATERMARK_TEXT_MAX_LENGTH } from '~/utils/watermark'

const LOGO_MAX_SIZE_MB = 2
const LOGO_MAX_DIMENSION = 2000 //Logo 最多占圖片寬度 100%，原圖長邊上限 1920px，再大也用不到

const { updateWatermarkSetting } = useWatermarkAPI()
const { setting, loadSetting, setSetting } = useWatermarkSetting()
const { uploadMultipleImagesToS3, removeImageFromS3Storage, getModelImagePublicUrl } = useS3()
const { sendToast } = useMyToast()
const { compressImg } = useImageCompress()

const fontOptions = [
    { value: WatermarkFont.Sans, label: '無襯線（黑體）' },
    { value: WatermarkFont.Serif, label: '襯線（明體）' },
    { value: WatermarkFont.Mono, label: '等寬' },
]

const loading = ref(true)
const saving = ref(false)
const compressingLogo = ref(false)
const draft = ref<WatermarkSetting>({ ...DEFAULT_WATERMARK_SETTING })
const logoFile = ref<File | null>(null) //選了還沒上傳的 Logo，按儲存時才上傳
const logoObjectUrl = ref('')
const sampleSrc = ref('')
let sampleObjectUrl = ''

const { isDirty, markClean } = useFormDirty(() => [draft.value, logoFile.value])

const logoPreviewSrc = computed(() => logoObjectUrl.value || (draft.value.logoUrl ? getModelImagePublicUrl(draft.value.logoUrl) : ''))

onMounted(async () => {
    sampleSrc.value = createSampleImage()
    await loadSetting(true)
    restore()
    loading.value = false
})
onBeforeUnmount(() => {
    setLogoFile(null)
    if (sampleObjectUrl) URL.revokeObjectURL(sampleObjectUrl)
})

// 沒選預覽圖時用一張漸層圖示意；canvas 無法套用 Tailwind class，這裡的 hex 是色階規則的例外（見 docs/watermark.md）
function createSampleImage() {
    const canvas = document.createElement('canvas')
    canvas.width = 1200
    canvas.height = 800
    const ctx = canvas.getContext('2d')!
    const gradient = ctx.createLinearGradient(0, 0, 1200, 800)
    gradient.addColorStop(0, '#8a97a3')
    gradient.addColorStop(0.5, '#4b5563')
    gradient.addColorStop(1, '#1f2937')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 1200, 800)
    return canvas.toDataURL('image/jpeg', 0.9)
}

function setLogoFile(file: File | null) {
    if (logoObjectUrl.value) URL.revokeObjectURL(logoObjectUrl.value)
    logoFile.value = file
    logoObjectUrl.value = file ? URL.createObjectURL(file) : ''
}

// 選檔後直接壓成 2MB 以內的 webp（保留透明底），不用自己先縮圖
async function handleSelectLogo(e: Event) {
    const input = e.target as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    if (!['image/png', 'image/webp', 'image/jpeg'].includes(file.type)) return sendToast({ title: '只能使用 PNG、WebP 或 JPEG 圖片', color: 'red' })
    compressingLogo.value = true
    const compressed = await compressImg(file, { maxSizeMB: LOGO_MAX_SIZE_MB, maxWidthOrHeight: LOGO_MAX_DIMENSION, fileType: 'image/webp' })
    compressingLogo.value = false
    if (!compressed || compressed.size > LOGO_MAX_SIZE_MB * 1024 * 1024) return sendToast({ title: 'Logo 壓縮失敗', description: '請換一張圖片再試', color: 'red' })
    setLogoFile(compressed)
}

function removeLogo() {
    setLogoFile(null)
    draft.value.logoUrl = ''
}

function handleSelectSample(e: Event) {
    const input = e.target as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    if (!file?.type.startsWith('image/')) return
    if (sampleObjectUrl) URL.revokeObjectURL(sampleObjectUrl)
    sampleObjectUrl = URL.createObjectURL(file)
    sampleSrc.value = sampleObjectUrl
}

function restore() {
    draft.value = normalizeWatermarkSetting(setting.value)
    setLogoFile(null)
    markClean()
}

async function save() {
    saving.value = true
    const oldLogoUrl = setting.value?.logoUrl ?? ''
    let uploadedLogoUrl = ''
    try {
        if (logoFile.value) {
            [uploadedLogoUrl] = await uploadMultipleImagesToS3([logoFile.value], { bucketName: StorageBucket.images, modelId: 0, fileNameTitle: 'watermark_logo' })
        }
    } catch {
        saving.value = false
        return sendToast({ title: 'Logo 上傳失敗', description: '請稍後再試', color: 'red' })
    }
    const saved = await updateWatermarkSetting({ ...draft.value, logoUrl: uploadedLogoUrl || draft.value.logoUrl })
    saving.value = false
    //失敗時錯誤訊息由 API 層 toast，刪掉剛上傳的 Logo
    if (!saved) {
        if (uploadedLogoUrl) removeImageFromS3Storage({ bucketName: StorageBucket.images, url: uploadedLogoUrl }).catch(() => null)
        return
    }
    //儲存成功才刪掉被換掉或移除的舊 Logo（已上傳的圖片浮水印已合成進去，不受影響）
    if (oldLogoUrl && oldLogoUrl !== saved.logoUrl) removeImageFromS3Storage({ bucketName: StorageBucket.images, url: oldLogoUrl }).catch(() => null)
    setSetting(saved)
    restore()
    sendToast({ title: '已儲存浮水印設定', color: 'green', icon: 'i-heroicons-information-circle' })
}
</script>
