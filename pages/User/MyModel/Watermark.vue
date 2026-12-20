<template>
    <main class="space-y-6">
        <section>
            <SectionTitle title="浮水印設定" icon="i-heroicons-sparkles" />
            <ul class="mb-4 list-disc space-y-1 pl-5 text-sm text-steel-300">
                <li>可存多組浮水印（最多 {{ WATERMARK_MAX_COUNT }} 組），上傳圖片時預設使用「預設」那組，每張圖可另外換成其他組。</li>
                <li>上傳完成圖片、製作圖片、商品實拍照時，可逐張勾選「加浮水印」並選擇位置（預設不加）。</li>
                <li>浮水印在上傳時就合成進圖片，之後修改或刪除這裡的浮水印不會改變已上傳的圖片。</li>
                <li>編輯時沒加過浮水印的舊圖也能補加，會存成新的圖片並在儲存後刪掉舊圖。</li>
            </ul>
        </section>

        <p v-if="loading" class="py-8 text-center text-steel-300">載入中…</p>
        <template v-else>
            <section class="flex flex-wrap items-end gap-3">
                <MyFormGroup label="編輯中的浮水印" class="min-w-[12rem] grow sm:grow-0">
                    <MySelect
                        :model-value="selectedId ?? NEW_OPTION_VALUE"
                        :options="selectOptions"
                        option-attribute="label"
                        value-attribute="value"
                        :disabled="busy"
                        @update:model-value="(value: number) => guardDiscard(() => selectWatermark(value))"
                    />
                </MyFormGroup>
                <div class="flex flex-wrap gap-2">
                    <UButton icon="i-heroicons-plus" color="gray" variant="outline" label="新增" :disabled="busy || isFull" @click="guardDiscard(startNew)" />
                    <UButton icon="i-heroicons-document-duplicate" color="gray" variant="outline" label="複製這組" :disabled="busy || isFull || !current" @click="guardDiscard(startCopy)" />
                    <UButton icon="i-heroicons-star" color="gray" variant="outline" label="設為預設" :disabled="busy || !current || current.isDefault" :loading="settingDefault" @click="makeDefault" />
                    <UButton icon="i-heroicons-trash" color="red" variant="outline" label="刪除" :disabled="busy || !current || current.isDefault" @click="deleteOpen = true" />
                </div>
                <p v-if="isFull" class="w-full text-sm text-steel-300">已達 {{ WATERMARK_MAX_COUNT }} 組上限，要新增請先刪除不用的浮水印。</p>
                <p v-if="current?.isDefault" class="w-full text-sm text-steel-300">這組是預設浮水印，不能刪除；要刪除請先把其他組設為預設。</p>
            </section>

            <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <section class="space-y-4">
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

                    <div class="flex flex-wrap items-center gap-3 pt-2">
                        <UButton color="primary" :label="selectedId === null ? '新增浮水印' : '儲存'" :loading="saving" :disabled="!canSave" @click="save" />
                        <UButton color="gray" variant="outline" :label="selectedId === null ? '取消新增' : '還原'" :disabled="busy || (!isDirty && selectedId !== null) || !watermarks.length" @click="cancelEdit" />
                        <p v-if="!isWatermarkReady(draft) && !logoFile" class="text-sm text-acent-300">{{ draft.mode === WatermarkMode.Text ? '尚未輸入文字' : '尚未上傳 Logo' }}，上傳圖片時還不能用這組浮水印</p>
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
        </template>

        <ConfirmModal
            v-model="discardOpen"
            title="放棄未儲存的修改？"
            description="目前這組浮水印有修改尚未儲存，切換後修改會遺失。"
            confirm-label="放棄修改"
            danger
            @confirm="confirmDiscard"
        />
        <ConfirmModal
            v-model="deleteOpen"
            :title="`刪除浮水印「${current?.name ?? ''}」？`"
            description="已上傳的圖片不受影響（浮水印已合成進圖片）；這組的 Logo 圖檔會一併刪除。"
            confirm-label="刪除"
            danger
            :loading="deleting"
            @confirm="confirmDelete"
        />
    </main>
</template>

<script setup lang="ts">
import useWatermarkAPI from '~/composables/api/useWatermarkAPI'
import { StorageBucket } from '~/types/storage'
import { WatermarkFont, WatermarkMode, type Watermark, type WatermarkSetting } from '~/types/watermark'
import {
    DEFAULT_WATERMARK_SETTING,
    getDefaultWatermark,
    isWatermarkLogoUrl,
    isWatermarkReady,
    normalizeWatermarkSetting,
    WATERMARK_LOGO_FILE_PREFIX,
    WATERMARK_MAX_COUNT,
    WATERMARK_NAME_MAX_LENGTH,
    WATERMARK_RANGES,
    WATERMARK_TEXT_MAX_LENGTH,
} from '~/utils/watermark'

type WatermarkDraft = WatermarkSetting & { name: string }

const LOGO_MAX_SIZE_MB = 2
const LOGO_MAX_DIMENSION = 2000 //Logo 最多占圖片寬度 100%，原圖長邊上限 1920px，再大也用不到
const NEW_OPTION_VALUE = 0 //下拉選單裡「新增中（未儲存）」的值，id 從 1 開始不會撞到

const { createWatermark, updateWatermark, deleteWatermark, setDefaultWatermark } = useWatermarkAPI()
const { watermarks: savedWatermarks, loadWatermarks, setWatermarks } = useWatermarks()
const { fetchR2Original } = useWatermark()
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
const deleting = ref(false)
const settingDefault = ref(false)
const copying = ref(false)
const compressingLogo = ref(false)
const selectedId = ref<number | null>(null) //null 代表正在新增（還沒儲存）
const draft = ref<WatermarkDraft>(createDraft(''))
const logoFile = ref<File | null>(null) //選了還沒上傳的 Logo，按儲存時才上傳
const logoObjectUrl = ref('')
const sampleSrc = ref('')
let sampleObjectUrl = ''
const discardOpen = ref(false)
const deleteOpen = ref(false)
let pendingAction: (() => void | Promise<void>) | null = null

const { isDirty, markClean } = useFormDirty(() => [draft.value, logoFile.value])

const watermarks = computed(() => savedWatermarks.value ?? [])
const current = computed(() => watermarks.value.find(watermark => watermark.id === selectedId.value) ?? null)
const isFull = computed(() => watermarks.value.length >= WATERMARK_MAX_COUNT)
const busy = computed(() => saving.value || deleting.value || settingDefault.value || copying.value || compressingLogo.value)
const canSave = computed(() => !busy.value && (isDirty.value || selectedId.value === null) && draft.value.name.trim() !== '')
const selectOptions = computed(() => [
    ...watermarks.value.map(watermark => ({ value: watermark.id, label: watermark.isDefault ? `${watermark.name}（預設）` : watermark.name })),
    ...(selectedId.value === null ? [{ value: NEW_OPTION_VALUE, label: '新增中（未儲存）' }] : []),
])
const logoPreviewSrc = computed(() => logoObjectUrl.value || (draft.value.logoUrl ? getModelImagePublicUrl(draft.value.logoUrl) : ''))

onMounted(async () => {
    sampleSrc.value = createSampleImage()
    await loadWatermarks(true)
    const initial = getDefaultWatermark(watermarks.value)
    if (initial) selectWatermark(initial.id)
    else startNew()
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

function createDraft(name: string, setting?: Partial<WatermarkSetting>): WatermarkDraft {
    return { name, ...normalizeWatermarkSetting(setting ?? DEFAULT_WATERMARK_SETTING) }
}

// 不跟現有名稱重複的新名稱，超過長度上限時截短基底
function uniqueName(base: string) {
    const names = new Set(watermarks.value.map(watermark => watermark.name))
    for (let i = 1; ; i++) {
        const suffix = i === 1 ? '' : ` ${i}`
        const name = `${base.slice(0, WATERMARK_NAME_MAX_LENGTH - suffix.length)}${suffix}`
        if (!names.has(name)) return name
    }
}

function setLogoFile(file: File | null) {
    if (logoObjectUrl.value) URL.revokeObjectURL(logoObjectUrl.value)
    logoFile.value = file
    logoObjectUrl.value = file ? URL.createObjectURL(file) : ''
}

// 有未儲存的修改時先確認放棄，再執行切換
function guardDiscard(action: () => void | Promise<void>) {
    if (!isDirty.value) return action()
    pendingAction = action
    discardOpen.value = true
}
function confirmDiscard() {
    discardOpen.value = false
    const action = pendingAction
    pendingAction = null
    action?.()
}

function selectWatermark(id: number) {
    const watermark = watermarks.value.find(item => item.id === id)
    if (!watermark) return
    selectedId.value = watermark.id
    draft.value = createDraft(watermark.name, watermark)
    setLogoFile(null)
    markClean()
}

function startNew() {
    selectedId.value = null
    draft.value = createDraft(uniqueName(watermarks.value.length ? '新浮水印' : '預設浮水印'))
    setLogoFile(null)
    markClean()
}

// 複製目前這組；有 Logo 時另外複製一份檔案，每組各自擁有自己的 Logo，刪除其中一組不會影響另一組
async function startCopy() {
    const source = current.value
    if (!source) return
    let logo: File | null = null
    if (source.logoUrl) {
        copying.value = true
        const blob = await fetchR2Original(StorageBucket.images, source.logoUrl)
        copying.value = false
        if (!blob) return sendToast({ title: '複製 Logo 失敗', description: '請稍後再試', color: 'red' })
        logo = new File([blob], WATERMARK_LOGO_FILE_PREFIX, { type: blob.type })
    }
    selectedId.value = null
    draft.value = createDraft(uniqueName(`${source.name} 複本`), { ...source, logoUrl: '' })
    setLogoFile(logo)
    //複製出來的內容視為未修改，直接按「新增浮水印」即可儲存
    markClean()
}

function cancelEdit() {
    if (selectedId.value !== null) return selectWatermark(selectedId.value)
    const fallback = getDefaultWatermark(watermarks.value)
    if (fallback) selectWatermark(fallback.id)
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

// 刪除不再使用的 Logo；只刪浮水印 Logo 流程上傳的檔案，其他組還在用同一個檔案時不刪
function removeLogoFile(url: string, list: Watermark[]) {
    if (!url || !isWatermarkLogoUrl(url) || list.some(watermark => watermark.logoUrl === url)) return
    removeImageFromS3Storage({ bucketName: StorageBucket.images, url }).catch(() => null)
}

async function save() {
    saving.value = true
    //開始儲存前先記下要送出的內容（儲存中切換選單已停用，這裡再保險一次）
    const editingId = selectedId.value
    const oldLogoUrl = current.value?.logoUrl ?? ''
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
    const list = editingId === null ? [...watermarks.value, saved] : watermarks.value.map(watermark => watermark.id === saved.id ? saved : watermark)
    setWatermarks(list)
    //儲存成功才刪掉被換掉或移除的舊 Logo（已上傳的圖片浮水印已合成進去，不受影響）
    if (oldLogoUrl !== saved.logoUrl) removeLogoFile(oldLogoUrl, list)
    selectWatermark(saved.id)
    sendToast({ title: editingId === null ? '已新增浮水印' : '已儲存浮水印', color: 'green', icon: 'i-heroicons-information-circle' })
}

async function makeDefault() {
    if (!current.value) return
    settingDefault.value = true
    const list = await setDefaultWatermark(current.value.id)
    settingDefault.value = false
    if (!list) return
    setWatermarks(list)
    sendToast({ title: `已將「${current.value?.name ?? ''}」設為預設`, color: 'green', icon: 'i-heroicons-information-circle' })
}

async function confirmDelete() {
    const target = current.value
    if (!target) return
    deleting.value = true
    const result = await deleteWatermark(target.id)
    deleting.value = false
    if (!result) return
    deleteOpen.value = false
    const list = watermarks.value.filter(watermark => watermark.id !== target.id)
    setWatermarks(list)
    //API 成功後才刪 Logo 檔
    removeLogoFile(target.logoUrl, list)
    const fallback = getDefaultWatermark(list)
    if (fallback) selectWatermark(fallback.id)
    else startNew()
    sendToast({ title: `已刪除浮水印「${target.name}」`, color: 'green', icon: 'i-heroicons-information-circle' })
}
</script>
