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
        <section v-else class="space-y-3">
            <div class="flex flex-wrap items-center gap-3">
                <UButton icon="i-heroicons-plus" color="primary" label="新增浮水印" :disabled="busy || isFull" @click="openNew" />
                <label class="cursor-pointer text-sm text-acent-300 underline">
                    換一張預覽圖
                    <input type="file" accept="image/*" class="sr-only" @change="onSelectSampleInput">
                </label>
                <p v-if="isFull" class="w-full text-sm text-steel-300">已達 {{ WATERMARK_MAX_COUNT }} 組上限，要新增請先刪除不用的浮水印。</p>
            </div>
            <p class="text-xs text-steel-300">預設那組不能刪除，要刪除請先把其他組設為預設；預覽圖只在這台裝置上顯示，不會上傳。</p>

            <p v-if="!watermarks.length" class="py-8 text-center text-steel-300">還沒有浮水印，按「新增浮水印」建立第一組（會自動設為預設）</p>
            <div v-else class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                <WatermarkCard
                    v-for="watermark in watermarks"
                    :key="watermark.id"
                    :watermark="watermark"
                    :sample-src="sampleSrc"
                    :can-copy="!isFull"
                    :disabled="busy"
                    @edit="openEdit(watermark)"
                    @copy="openCopy(watermark)"
                    @set-default="makeDefault(watermark)"
                    @delete="openDelete(watermark)"
                />
            </div>
        </section>

        <WatermarkEditModal v-if="formSource" v-model="formOpen" :source="formSource" :sample-src="sampleSrc" @select-sample="setSampleFile" />
        <ConfirmModal
            v-model="deleteOpen"
            :title="`刪除浮水印「${deleteTarget?.name ?? ''}」？`"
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
import { type Watermark, type WatermarkFormSource } from '~/types/watermark'
import { DEFAULT_WATERMARK_SETTING, getUniqueWatermarkName, WATERMARK_LOGO_FILE_PREFIX, WATERMARK_MAX_COUNT } from '~/utils/watermark'

const { deleteWatermark, setDefaultWatermark } = useWatermarkAPI()
const { watermarks: savedWatermarks, loadWatermarks, setWatermarks, removeUnusedLogo } = useWatermarks()
const { fetchR2Original } = useWatermark()
const { sendToast } = useMyToast()

const loading = ref(true)
const deleting = ref(false)
const settingDefault = ref(false)
const copying = ref(false)
const formOpen = ref(false)
const formSource = ref<WatermarkFormSource | null>(null)
const deleteOpen = ref(false)
const deleteTarget = ref<Watermark | null>(null) //關閉動畫期間保留，標題才不會變空白
const sampleSrc = ref('')
let sampleObjectUrl = ''

const watermarks = computed(() => savedWatermarks.value ?? [])
const isFull = computed(() => watermarks.value.length >= WATERMARK_MAX_COUNT)
const busy = computed(() => deleting.value || settingDefault.value || copying.value)

onMounted(async () => {
    sampleSrc.value = createSampleImage()
    await loadWatermarks(true)
    loading.value = false
})
onBeforeUnmount(() => {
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

// 預覽底圖：列表卡片與編輯彈窗共用同一張
function setSampleFile(file: File) {
    if (sampleObjectUrl) URL.revokeObjectURL(sampleObjectUrl)
    sampleObjectUrl = URL.createObjectURL(file)
    sampleSrc.value = sampleObjectUrl
}
function onSelectSampleInput(e: Event) {
    const input = e.target as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    if (file?.type.startsWith('image/')) setSampleFile(file)
}

function openForm(source: WatermarkFormSource) {
    formSource.value = source
    formOpen.value = true
}

function uniqueName(base: string) {
    return getUniqueWatermarkName(base, watermarks.value.map(watermark => watermark.name))
}

function openNew() {
    openForm({ id: null, name: uniqueName(watermarks.value.length ? '新浮水印' : '預設浮水印'), setting: DEFAULT_WATERMARK_SETTING, logo: null })
}

function openEdit(watermark: Watermark) {
    openForm({ id: watermark.id, name: watermark.name, setting: watermark, logo: null })
}

// 複製：開新增彈窗帶入原本那組的內容；有 Logo 時另外取回一份檔案，每組各自擁有自己的 Logo，刪除其中一組不會影響另一組
async function openCopy(source: Watermark) {
    let logo: File | null = null
    if (source.logoUrl) {
        copying.value = true
        const blob = await fetchR2Original(StorageBucket.images, source.logoUrl)
        copying.value = false
        if (!blob) return sendToast({ title: '複製 Logo 失敗', description: '請稍後再試', color: 'red' })
        logo = new File([blob], WATERMARK_LOGO_FILE_PREFIX, { type: blob.type })
    }
    openForm({ id: null, name: uniqueName(`${source.name} 複本`), setting: { ...source, logoUrl: '' }, logo })
}

function openDelete(watermark: Watermark) {
    deleteTarget.value = watermark
    deleteOpen.value = true
}

async function makeDefault(target: Watermark) {
    settingDefault.value = true
    const list = await setDefaultWatermark(target.id)
    settingDefault.value = false
    if (!list) return
    setWatermarks(list)
    sendToast({ title: `已將「${target.name}」設為預設`, color: 'green', icon: 'i-heroicons-information-circle' })
}

async function confirmDelete() {
    const target = deleteTarget.value
    if (!target) return
    deleting.value = true
    const result = await deleteWatermark(target.id)
    deleting.value = false
    if (!result) return
    deleteOpen.value = false
    const list = watermarks.value.filter(watermark => watermark.id !== target.id)
    setWatermarks(list)
    //API 成功後才刪 Logo 檔
    removeUnusedLogo(target.logoUrl, list)
    sendToast({ title: `已刪除浮水印「${target.name}」`, color: 'green', icon: 'i-heroicons-information-circle' })
}
</script>
