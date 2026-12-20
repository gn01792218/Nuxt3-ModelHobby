<template>
    <FormModal v-slot="{ requestClose }" v-model="isOpen" :busy="busy" :dirty="isDirty" :ui="{ width: 'sm:max-w-5xl' }">
        <div class="space-y-4 p-4">
            <h2 class="text-lg font-bold">{{ isNew ? '新增浮水印' : '編輯浮水印' }}</h2>
            <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <!-- 手機預覽放上面，調整時看得到；桌機放右邊 -->
                <section class="min-w-0 space-y-2 lg:sticky lg:top-4 lg:order-2 lg:self-start">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <h3 class="font-bold">預覽</h3>
                        <label class="cursor-pointer text-sm text-acent-300 underline">
                            換一張預覽圖
                            <input type="file" accept="image/*" class="sr-only" @change="onSelectSample">
                        </label>
                    </div>
                    <WatermarkPreviewCanvas
                        :src="sampleSrc"
                        :setting="draft"
                        :position="draft.position"
                        :logo-src="logoObjectUrl || undefined"
                        :max-width="960"
                        class="overflow-hidden rounded"
                    />
                    <p class="text-xs text-steel-300">預覽圖只在這台裝置上顯示，不會上傳。</p>
                </section>

                <section class="min-w-0 space-y-4 lg:order-1">
                    <MyFormGroup :label="`名稱（最多 ${WATERMARK_NAME_MAX_LENGTH} 字，不可重複）`">
                        <MyInput v-model="draft.name" placeholder="例如 文字右下角" :maxlength="WATERMARK_NAME_MAX_LENGTH" />
                    </MyFormGroup>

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
                </section>
            </div>

            <div class="flex flex-wrap items-center justify-end gap-3 pt-2">
                <p v-if="!isWatermarkReady(draft) && !logoFile" class="mr-auto text-sm text-acent-300">{{ draft.mode === WatermarkMode.Text ? '尚未輸入文字' : '尚未上傳 Logo' }}，上傳圖片時還不能用這組浮水印</p>
                <UButton label="取消" color="gray" variant="outline" :disabled="busy" @click="requestClose" />
                <UButton color="primary" :label="isNew ? '新增' : '儲存'" :loading="saving" :disabled="!canSave" @click="save" />
            </div>
        </div>
    </FormModal>
</template>

<script setup lang="ts">
import useWatermarkAPI from '~/composables/api/useWatermarkAPI'
import { StorageBucket } from '~/types/storage'
import { WatermarkFont, WatermarkMode, type WatermarkFormSource, type WatermarkSetting } from '~/types/watermark'
import {
    isWatermarkReady,
    normalizeWatermarkSetting,
    WATERMARK_LOGO_FILE_PREFIX,
    WATERMARK_NAME_MAX_LENGTH,
    WATERMARK_RANGES,
    WATERMARK_TEXT_MAX_LENGTH,
} from '~/utils/watermark'

// 新增／編輯一組浮水印的彈窗：source.id 為 null 是新增（複製也是新增，帶入原本那組的內容）
// 選的 Logo 按儲存才上傳；儲存成功才刪被換掉的舊 Logo，失敗就刪剛上傳的新 Logo
const props = defineProps<{
    source: WatermarkFormSource
    sampleSrc: string //預覽底圖，由設定頁管理（列表卡片也用同一張）
}>()
const emit = defineEmits<{ selectSample: [file: File] }>()
const isOpen = defineModel<boolean>({ default: false })

type WatermarkDraft = WatermarkSetting & { name: string }

const LOGO_MAX_SIZE_MB = 2
const LOGO_MAX_DIMENSION = 2000 //Logo 最多占圖片寬度 100%，原圖長邊上限 1920px，再大也用不到

const { createWatermark, updateWatermark } = useWatermarkAPI()
const { watermarks: savedWatermarks, setWatermarks, removeUnusedLogo } = useWatermarks()
const { uploadMultipleImagesToS3, removeImageFromS3Storage, getModelImagePublicUrl } = useS3()
const { sendToast } = useMyToast()
const { compressImg } = useImageCompress()

const fontOptions = [
    { value: WatermarkFont.Sans, label: '無襯線（黑體）' },
    { value: WatermarkFont.Serif, label: '襯線（明體）' },
    { value: WatermarkFont.Mono, label: '等寬' },
]

const draft = ref<WatermarkDraft>(createDraft())
const logoFile = ref<File | null>(null) //選了還沒上傳的 Logo
const logoObjectUrl = ref('')
const saving = ref(false)
const compressingLogo = ref(false)

const { isDirty, markClean } = useFormDirty(() => [draft.value, logoFile.value])

const isNew = computed(() => props.source.id === null)
const busy = computed(() => saving.value || compressingLogo.value)
//新增時沒改內容也能直接送出（例如複製後原樣新增）
const canSave = computed(() => !busy.value && (isDirty.value || isNew.value) && draft.value.name.trim() !== '')
const logoPreviewSrc = computed(() => logoObjectUrl.value || (draft.value.logoUrl ? getModelImagePublicUrl(draft.value.logoUrl) : ''))

function createDraft(): WatermarkDraft {
    return { name: props.source.name, ...normalizeWatermarkSetting(props.source.setting) }
}

function setLogoFile(file: File | null) {
    if (logoObjectUrl.value) URL.revokeObjectURL(logoObjectUrl.value)
    logoFile.value = file
    logoObjectUrl.value = file ? URL.createObjectURL(file) : ''
}

//父層常在設定 source 的同時打開彈窗，需要 immediate 才會帶入；關閉時釋放 Logo 的 object URL
watch(() => [props.source, isOpen.value], () => {
    if (!isOpen.value) return setLogoFile(null)
    draft.value = createDraft()
    setLogoFile(props.source.logo)
    markClean()
}, { immediate: true })
onBeforeUnmount(() => setLogoFile(null))

function onSelectSample(e: Event) {
    const input = e.target as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    if (file?.type.startsWith('image/')) emit('selectSample', file)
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

async function save() {
    saving.value = true
    //開始儲存前先記下要送出的內容
    const editingId = props.source.id
    const list = savedWatermarks.value ?? []
    const oldLogoUrl = list.find(watermark => watermark.id === editingId)?.logoUrl ?? ''
    const snapshot = { ...draft.value }
    const pendingLogo = logoFile.value
    let uploadedLogoUrl = ''
    try {
        if (pendingLogo) {
            [uploadedLogoUrl] = await uploadMultipleImagesToS3([pendingLogo], { bucketName: StorageBucket.images, modelId: 0, fileNameTitle: WATERMARK_LOGO_FILE_PREFIX })
        }
    } catch {
        saving.value = false
        return sendToast({ title: 'Logo 上傳失敗', description: '請稍後再試', color: 'red' })
    }
    const payload = { ...snapshot, logoUrl: uploadedLogoUrl || snapshot.logoUrl }
    const saved = editingId === null ? await createWatermark(payload) : await updateWatermark(editingId, payload)
    saving.value = false
    //失敗時錯誤訊息由 API 層 toast，刪掉剛上傳的 Logo
    if (!saved) {
        if (uploadedLogoUrl) removeImageFromS3Storage({ bucketName: StorageBucket.images, url: uploadedLogoUrl }).catch(() => null)
        return
    }
    const current = savedWatermarks.value ?? []
    const next = editingId === null ? [...current, saved] : current.map(watermark => watermark.id === saved.id ? saved : watermark)
    setWatermarks(next)
    //儲存成功才刪掉被換掉或移除的舊 Logo（已上傳的圖片浮水印已合成進去，不受影響）
    if (oldLogoUrl !== saved.logoUrl) removeUnusedLogo(oldLogoUrl, next)
    isOpen.value = false
    sendToast({ title: editingId === null ? '已新增浮水印' : '已儲存浮水印', color: 'green', icon: 'i-heroicons-information-circle' })
}
</script>
