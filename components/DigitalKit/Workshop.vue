<template>
    <div class="space-y-3">
        <!-- 階段切換：隨時可以來回切換，各階段沒有東西可做時會說明原因 -->
        <nav aria-label="組裝階段" class="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
            <button
                v-for="(stage, index) in KIT_STAGES"
                :key="stage"
                type="button"
                class="flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold ring-1 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300 motion-reduce:transition-none"
                :class="progress.stage === stage ? 'bg-ochre-400 text-earth-950 ring-ochre-300' : 'bg-white/5 text-steel-100 ring-white/15 hover:bg-white/10'"
                :aria-current="progress.stage === stage ? 'step' : undefined"
                @click="setStage(stage)"
            >
                <span class="flex h-5 w-5 items-center justify-center rounded-full text-xs" :class="progress.stage === stage ? 'bg-earth-950/15' : 'bg-white/10'">
                    <UIcon v-if="isStageDone(stage)" name="i-heroicons-check-16-solid" class="h-4 w-4" aria-hidden="true" />
                    <template v-else>{{ index + 1 }}</template>
                </span>
                {{ KIT_STAGE_LABELS[stage] }}
            </button>
        </nav>

        <div class="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_340px]">
            <!-- 3D 畫面 -->
            <div class="relative min-w-0 overflow-hidden rounded-2xl bg-gradient-to-b from-steel-800 via-steel-900 to-earth-950 ring-1 ring-white/10">
                <div ref="canvasHost" class="h-[56vh] min-h-[320px] w-full lg:h-[620px]" :aria-label="sceneLabel" role="img" />
                <p v-if="sceneError" class="absolute inset-0 flex items-center justify-center p-6 text-center text-steel-100">{{ sceneError }}</p>
                <!-- 畫面上的操作提示 -->
                <p v-if="hint && !sceneError" class="pointer-events-none absolute inset-x-3 top-3 mx-auto w-fit max-w-full rounded-full bg-earth-950/80 px-3 py-1 text-center text-xs text-steel-50 ring-1 ring-white/10 sm:py-1.5 sm:text-sm" aria-live="polite">{{ hint }}</p>
                <div class="absolute bottom-3 right-3 flex gap-2">
                    <UButton v-if="progress.stage !== 'done'" size="sm" color="gray" variant="solid" :icon="soundOn ? 'i-heroicons-speaker-wave' : 'i-heroicons-speaker-x-mark'" :aria-label="soundOn ? '關閉音效' : '開啟音效'" @click="soundOn = !soundOn" />
                    <UButton size="sm" color="gray" variant="solid" icon="i-heroicons-arrows-pointing-in" aria-label="重設視角" @click="scene.resetView()" />
                </div>
                <p v-if="saveText" class="absolute bottom-3 left-3 rounded-full bg-earth-950/80 px-3 py-1 text-xs ring-1 ring-white/10" :class="saveStatus === 'error' || saveStatus === 'stopped' ? 'text-ochre-300' : 'text-steel-200'" role="status">{{ saveText }}</p>
            </div>

            <!-- 操作面板 -->
            <PanelCard class="min-w-0 space-y-4">
                <div class="flex items-center justify-between gap-2">
                    <p class="text-sm text-steel-300">
                        已剪下 {{ summary.cutParts }}/{{ summary.totalParts }}・已組裝 {{ summary.assembledParts }}/{{ summary.totalParts }}<span v-if="summary.cutParts">・打磨 {{ summary.sandedParts }}/{{ summary.totalParts }}</span>
                    </p>
                    <button v-if="progress.mode" type="button" class="shrink-0 rounded-full bg-white/5 px-2 py-0.5 text-xs text-steel-100 ring-1 ring-white/15 hover:bg-white/10" @click="showModeChooser = true">
                        {{ KIT_MODE_LABELS[progress.mode] }}・切換
                    </button>
                </div>
                <ProgressBar :value="summary.percent" :max="100" :label="`完成度 ${summary.percent}%`" track-class="bg-white/10" bar-class="bg-ochre-400" />

                <!-- 說明書：目前步驟 -->
                <div v-if="progress.mode === 'manual' && currentStep && (progress.stage === 'cut' || progress.stage === 'build')" class="rounded-xl bg-main-900/60 p-3 ring-1 ring-main-500/40">
                    <p class="text-xs font-bold text-main-200">說明書 步驟 {{ currentStepIndex + 1 }}/{{ kit.steps.length }}</p>
                    <p class="mt-0.5 font-bold text-steel-50">{{ currentStep.title }}</p>
                    <p class="mt-1 text-sm text-steel-200">{{ currentStep.description }}</p>
                </div>

                <DigitalKitPartTray
                    v-if="progress.stage === 'cut' || progress.stage === 'build'"
                    :kit="kit"
                    :progress="progress"
                    :stage="progress.stage"
                    :step-part-ids="stepPartIds"
                    :selected-part="selectedPart"
                    @cut-part="cutPart"
                    @sand="sandParts"
                    @select="selectBuildPart"
                    @attach="attachPart"
                    @go-stage="setStage"
                />
                <DigitalKitPaintPanel
                    v-else-if="progress.stage === 'paint'"
                    :kit="kit"
                    :progress="progress"
                    :selected-part="selectedPart"
                    @select="partId => selectedPart = partId"
                    @paint="paintParts"
                    @go-stage="setStage"
                />
                <DigitalKitDecalPanel
                    v-else-if="progress.stage === 'decal'"
                    v-model:pending-decal="pendingDecal"
                    :kit="kit"
                    :progress="progress"
                    :selected-decal="selectedDecal"
                    @update-decal="updateDecal"
                    @remove-decal="removeDecal"
                    @go-stage="setStage"
                />
                <DigitalKitDonePanel
                    v-else
                    :kit="kit"
                    :progress="progress"
                    :shareable="shareable"
                    :share-token="shareToken"
                    :share-busy="shareBusy"
                    @download="download"
                    @share-image="shareImage"
                    @sand="sandParts"
                    @share="enabled => emit('share', enabled)"
                    @reset="showReset = true"
                    @go-stage="setStage"
                />
            </PanelCard>
        </div>

        <DigitalKitModeChooser v-model="showModeChooser" :current="progress.mode" :dismissible="!!progress.mode" @choose="chooseMode" />
        <ConfirmModal v-model="showReset" title="重組這盒套件？" description="會清掉剪好的零件、組裝、上色與水貼，從板件重新開始；公開展示頁也會一併關閉。" confirm-label="重新開始" danger @confirm="resetProgress" />
    </div>
</template>

<script setup lang="ts">
import type { DigitalKit, KitFinish, KitMode, KitPlacedDecal, KitProgress, KitStage, KitVec3 } from '~/types/digitalKit'
import { KIT_STAGES } from '~/types/digitalKit'
import {
    KIT_DECALS_MAX, KIT_MODE_LABELS, KIT_STAGE_LABELS, cloneKitProgress, createInitialKitProgress, createKitDecalUid, gateKey, getCurrentKitStep, getKitAttachBlocker, isKitComplete, isPartFree, summarizeKitProgress,
} from '~/utils/digitalKit'

// 數位套件工作台：剪湯口 → 組裝（自由／說明書模式）→ 上色 → 水貼 → 完成；進度用 v-model 交給呼叫端儲存
// 收禮者頁面會自動存到伺服器，站長試玩只留在畫面上
const props = withDefaults(defineProps<{
    kit: DigitalKit
    saveStatus?: 'idle' | 'saving' | 'saved' | 'error' | 'stopped'
    stoppedText?: string // 停止自動存檔的原因
    shareable?: boolean // 收禮者才能開公開展示頁，站長試玩不行
    shareToken?: string | null
    shareBusy?: boolean
}>(), { saveStatus: 'idle', stoppedText: '', shareable: false, shareToken: null, shareBusy: false })
const emit = defineEmits<{ share: [enabled: boolean] }>()
const progress = defineModel<KitProgress>({ required: true })

const { sendToast } = useMyToast()
const selectedPart = ref<string | null>(null)
const selectedDecal = ref<string | null>(null)
const pendingDecal = ref<string | null>(null)
const showModeChooser = ref(!progress.value.mode)
const showReset = ref(false)
const soundOn = ref(true)

const summary = computed(() => summarizeKitProgress(props.kit, progress.value))
const complete = computed(() => isKitComplete(props.kit, progress.value.assembled))
const currentStepIndex = computed(() => getCurrentKitStep(props.kit, progress.value.assembled))
const currentStep = computed(() => props.kit.steps[currentStepIndex.value] ?? null)
const stepPartIds = computed(() => progress.value.mode === 'manual' ? currentStep.value?.partIds ?? [] : [])
const partName = (partId: string) => props.kit.parts.find(part => part.id === partId)?.name ?? ''

function update(patch: Partial<KitProgress>) {
    progress.value = { ...progress.value, ...patch }
}

function setStage(stage: KitStage) {
    if (stage === progress.value.stage) return
    selectedPart.value = null
    selectedDecal.value = null
    pendingDecal.value = null
    update({ stage })
}

function isStageDone(stage: KitStage) {
    if (stage === 'cut') return summary.value.cutParts === summary.value.totalParts
    if (stage === 'build') return complete.value
    if (stage === 'paint') return Object.keys(progress.value.paints).length > 0
    if (stage === 'decal') return progress.value.decals.length > 0
    return false
}

function chooseMode(mode: KitMode) {
    update({ mode })
    showModeChooser.value = false
}

// ---------- 剪湯口 ----------
let audio: AudioContext | null = null
function playSnip() {
    if (!soundOn.value || typeof AudioContext === 'undefined') return
    audio ??= new AudioContext()
    const length = Math.floor(audio.sampleRate * 0.05)
    const buffer = audio.createBuffer(1, length, audio.sampleRate)
    const data = buffer.getChannelData(0)
    for (let index = 0; index < length; index++) data[index] = (Math.random() * 2 - 1) * (1 - index / length) ** 3
    const source = audio.createBufferSource()
    const gain = audio.createGain()
    gain.gain.value = 0.35
    source.buffer = buffer
    source.connect(gain).connect(audio.destination)
    source.start()
}

// 打磨湯口痕：短促的沙沙聲（低通濾波的雜訊）
function playSand() {
    if (!soundOn.value || typeof AudioContext === 'undefined') return
    audio ??= new AudioContext()
    const length = Math.floor(audio.sampleRate * 0.25)
    const buffer = audio.createBuffer(1, length, audio.sampleRate)
    const data = buffer.getChannelData(0)
    for (let index = 0; index < length; index++) data[index] = (Math.random() * 2 - 1) * Math.sin(Math.PI * index / length)
    const source = audio.createBufferSource()
    const filter = audio.createBiquadFilter()
    const gain = audio.createGain()
    filter.type = 'lowpass'
    filter.frequency.value = 1800
    gain.gain.value = 0.25
    source.buffer = buffer
    source.connect(filter).connect(gain).connect(audio.destination)
    source.start()
}

// ---------- 打磨（選做）：已剪下的零件才能打磨，打磨後完成品上不會留下湯口痕 ----------
function sandParts(partIds: string[]) {
    const sanded = new Set(progress.value.sanded)
    const added = props.kit.parts
        .filter(part => partIds.includes(part.id) && !sanded.has(part.id) && isPartFree(part, progress.value.cutGates))
        .map(part => part.id)
    if (!added.length) return
    playSand()
    update({ sanded: [...progress.value.sanded, ...added] })
}

function cutGates(keys: string[]) {
    const before = new Set(progress.value.cutGates)
    const added = keys.filter(key => !before.has(key))
    if (!added.length) return
    const cutGates = [...progress.value.cutGates, ...added]
    playSnip()
    const freed = props.kit.parts.filter(part => !isPartFree(part, before) && isPartFree(part, cutGates))
    update({ cutGates })
    //每個零件取下時只更新清單，全部剪完才提示
    if (freed.length && cutGates.length === props.kit.parts.reduce((sum, part) => sum + part.gates.length, 0)) {
        sendToast({ id: 'kit-all-cut', title: '零件全部剪下來了，可以開始組裝！', color: 'green', icon: 'i-heroicons-sparkles' })
    }
}
// 鍵盤或湯口太小點不到時：一次剪斷這個零件的所有湯口
function cutPart(partId: string) {
    const part = props.kit.parts.find(item => item.id === partId)
    if (part) cutGates(part.gates.map((_, index) => gateKey(part.id, index)))
}

// ---------- 組裝 ----------
function selectBuildPart(partId: string | null) {
    selectedPart.value = selectedPart.value === partId ? null : partId
}

function attachPart(partId: string) {
    const blocker = getKitAttachBlocker(props.kit, progress.value, partId)
    if (blocker) {
        sendToast({ id: 'kit-blocked', title: blocker, color: 'ochre', icon: 'i-heroicons-exclamation-triangle' })
        return
    }
    const assembled = [...progress.value.assembled, partId]
    selectedPart.value = null
    const finished = isKitComplete(props.kit, assembled)
    update({ assembled, ...(finished ? { stage: 'paint' as const } : {}) })
    if (finished) sendToast({ id: 'kit-assembled', title: '組裝完成！接下來可以上色、貼水貼', color: 'green', icon: 'i-heroicons-sparkles' })
}

// ---------- 上色 ----------
function paintParts(partIds: string[], paint: { color: string, finish: KitFinish } | null) {
    const paints = { ...progress.value.paints }
    for (const partId of partIds) {
        if (paint) paints[partId] = paint
        else delete paints[partId]
    }
    update({ paints })
}

// ---------- 水貼 ----------
function placeDecal(hit: { partId: string, piece: number, position: KitVec3, normal: KitVec3 }) {
    if (!pendingDecal.value) {
        selectedDecal.value = null
        return
    }
    if (progress.value.decals.length >= KIT_DECALS_MAX) {
        sendToast({ id: 'kit-decal-max', title: `水貼最多貼 ${KIT_DECALS_MAX} 張`, color: 'ochre', icon: 'i-heroicons-exclamation-triangle' })
        return
    }
    const decal: KitPlacedDecal = {
        uid: createKitDecalUid(progress.value.decals),
        decalId: pendingDecal.value,
        ...hit,
        size: props.kit.decalSize.default,
        angle: 0,
    }
    update({ decals: [...progress.value.decals, decal] })
    selectedDecal.value = decal.uid
    pendingDecal.value = null
}
function updateDecal(uid: string, patch: Partial<Pick<KitPlacedDecal, 'size' | 'angle'>>) {
    update({ decals: progress.value.decals.map(decal => decal.uid === uid ? { ...decal, ...patch } : decal) })
}
function removeDecal(uid: string) {
    update({ decals: progress.value.decals.filter(decal => decal.uid !== uid) })
    if (selectedDecal.value === uid) selectedDecal.value = null
}

// ---------- 完成 ----------
const canvasHost = ref<HTMLElement | null>(null)
const scene = useKitScene(canvasHost, () => props.kit, {
    onGateCut: key => cutGates([key]),
    onGhostPick: attachPart,
    onPartPick: (partId) => { selectedPart.value = partId },
    onSurfacePick: placeDecal,
    onNubPick: partId => sandParts([partId]),
    onDecalPick: (uid) => {
        selectedDecal.value = uid
        if (uid) pendingDecal.value = null
    },
})
const sceneError = scene.error

function download(url = scene.capture()) {
    if (!url) return
    const link = document.createElement('a')
    link.href = url
    link.download = `${props.kit.title}.png`
    link.click()
}

// 分享完成圖：支援分享檔案的裝置（多半是手機）直接叫出系統分享，其餘改成下載
async function shareImage() {
    const url = scene.capture()
    if (!url) return
    try {
        //同步把 data URL 轉成檔案：中間不等網路，系統分享才不會因為點擊授權過期被瀏覽器擋下
        const bytes = Uint8Array.from(atob(url.split(',')[1] ?? ''), char => char.charCodeAt(0))
        const file = new File([bytes], `${props.kit.title}.png`, { type: 'image/png' })
        if (navigator.canShare?.({ files: [file] })) {
            await navigator.share({ files: [file], title: props.kit.title })
            return
        }
    } catch (error) {
        //使用者自己取消分享不用處理
        if (error instanceof DOMException && error.name === 'AbortError') return
    }
    download(url)
}

function resetProgress() {
    progress.value = createInitialKitProgress()
    selectedPart.value = null
    selectedDecal.value = null
    pendingDecal.value = null
    showReset.value = false
    showModeChooser.value = true
}

// 3D 畫面跟著進度與選取更新（傳複本，避免把響應式物件交給 Three.js）
watchEffect(() => {
    const blocker = selectedPart.value && progress.value.stage === 'build' ? getKitAttachBlocker(props.kit, progress.value, selectedPart.value) : 'none'
    scene.update({
        stage: progress.value.stage,
        progress: cloneKitProgress(progress.value),
        selectedPart: selectedPart.value,
        selectedDecal: selectedDecal.value,
        showGhost: !blocker,
    })
})

const hint = computed(() => {
    switch (progress.value.stage) {
        case 'cut': return summary.value.cutParts < summary.value.totalParts ? '點湯口（零件旁的細條）剪斷' : ''
        case 'build':
            if (complete.value) return ''
            return selectedPart.value ? `點模型上發光的位置，把「${partName(selectedPart.value)}」裝上去` : '從零件盤選一個零件；點零件上的小凸點可以打磨湯口痕'
        case 'paint': return progress.value.assembled.length ? (selectedPart.value ? '' : '點模型上的零件來上色') : ''
        case 'decal':
            if (pendingDecal.value) return '點模型表面，把水貼貼上去'
            return progress.value.assembled.length ? '從水貼紙選一張，或點已貼上的水貼調整' : ''
        default: return ''
    }
})
const sceneLabel = computed(() => `${props.kit.title} 3D 畫面：${KIT_STAGE_LABELS[progress.value.stage]}，可拖曳旋轉、雙指或滾輪縮放`)
const saveText = computed(() => ({ idle: '', saving: '儲存中…', saved: '已自動儲存', error: '儲存失敗，稍後自動重試', stopped: props.stoppedText })[props.saveStatus])
</script>
