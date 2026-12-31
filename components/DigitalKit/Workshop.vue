<template>
    <div class="space-y-3">
        <div class="flex items-center gap-2">
            <!-- 階段切換：隨時可以來回切換，各階段沒有東西可做時會說明原因 -->
            <nav aria-label="組裝階段" class="-mx-1 flex min-w-0 flex-1 gap-1 overflow-x-auto px-1 pb-1">
                <button
                    v-for="(stage, index) in stages"
                    :key="stage"
                    type="button"
                    class="flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold ring-1 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300 motion-reduce:transition-none"
                    :class="activeStage === stage ? 'bg-ochre-400 text-earth-950 ring-ochre-300' : 'bg-white/5 text-steel-100 ring-white/15 hover:bg-white/10'"
                    :aria-current="activeStage === stage ? 'step' : undefined"
                    @click="setStage(stage)"
                >
                    <span class="flex h-5 w-5 items-center justify-center rounded-full text-xs" :class="activeStage === stage ? 'bg-earth-950/15' : 'bg-white/10'">
                        <UIcon v-if="isStageDone(stage)" name="i-heroicons-check-16-solid" class="h-4 w-4" aria-hidden="true" />
                        <template v-else>{{ index + 1 }}</template>
                    </span>
                    {{ KIT_STAGE_LABELS[stage] }}
                </button>
            </nav>
            <p v-if="saveText" class="shrink-0 text-xs" :class="saveStatus === 'error' || saveStatus === 'stopped' ? 'text-ochre-300' : 'text-steel-300'" role="status">{{ saveText }}</p>
        </div>

        <div class="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_360px]">
            <!-- 3D 畫面 -->
            <div class="relative h-[56dvh] min-h-[340px] min-w-0 overflow-hidden rounded-2xl bg-gradient-to-b from-steel-800 via-steel-900 to-earth-950 ring-1 ring-white/10 lg:h-[660px]">
                <div ref="canvasHost" class="absolute inset-0" :aria-label="sceneLabel" role="img" />
                <p v-if="sceneError" class="absolute inset-0 flex items-center justify-center p-6 text-center text-steel-100">{{ sceneError }}</p>

                <template v-if="!sceneError">
                    <div class="pointer-events-none absolute inset-x-2 top-2 flex items-start gap-2">
                        <!-- 引導：清楚寫出下一步要做的動作；裝錯或點錯時改成說明原因 -->
                        <div class="min-w-0 flex-1">
                            <div
                                v-if="activeStage === 'build'"
                                class="pointer-events-auto flex items-center gap-2 rounded-xl px-3 py-2 shadow-lg ring-1"
                                :class="notice ? 'bg-acent-900/95 text-acent-50 ring-acent-400/60' : 'bg-ochre-400 text-earth-950 ring-ochre-200'"
                                aria-live="polite"
                            >
                                <UIcon :name="notice ? 'i-heroicons-exclamation-triangle' : guideIcon" class="h-5 w-5 shrink-0" aria-hidden="true" />
                                <p class="min-w-0 flex-1 text-sm font-bold leading-snug">{{ notice || guideText }}</p>
                                <button
                                    v-if="!notice && guideAction"
                                    type="button"
                                    class="shrink-0 rounded-full bg-earth-950 px-3 py-1 text-xs font-bold text-ochre-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300"
                                    @click="guideAction.run()"
                                >
                                    {{ guideAction.label }}
                                </button>
                            </div>
                            <p v-else-if="hint" class="w-fit max-w-full rounded-full bg-earth-950/85 px-3 py-1.5 text-sm text-steel-50 ring-1 ring-white/10" aria-live="polite">{{ hint }}</p>
                        </div>
                        <!-- 板件／模型切換與畫面工具 -->
                        <div class="pointer-events-auto flex shrink-0 flex-col items-end gap-2">
                            <div v-if="activeStage === 'build'" class="flex rounded-full bg-earth-950/85 p-0.5 ring-1 ring-white/15" role="group" aria-label="畫面">
                                <button
                                    v-for="option in VIEW_OPTIONS"
                                    :key="option.value"
                                    type="button"
                                    class="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300 motion-reduce:transition-none"
                                    :class="view === option.value ? 'bg-ochre-400 text-earth-950' : 'text-steel-100 hover:bg-white/10'"
                                    :aria-pressed="view === option.value"
                                    @click="view = option.value"
                                >
                                    <UIcon :name="option.icon" class="h-4 w-4" aria-hidden="true" />{{ option.label }}
                                </button>
                            </div>
                            <div class="flex gap-1.5">
                                <UPopover :popper="{ placement: 'bottom-end' }">
                                    <UButton size="sm" color="gray" variant="solid" icon="i-heroicons-hand-raised" label="手勢" aria-label="3D 畫面操作手勢" />
                                    <template #panel>
                                        <div class="w-72 p-3">
                                            <p class="mb-2 text-sm font-bold text-steel-900 dark:text-steel-50">3D 畫面操作</p>
                                            <DigitalKitGestureGuide />
                                        </div>
                                    </template>
                                </UPopover>
                                <UButton size="sm" color="gray" variant="solid" icon="i-heroicons-question-mark-circle" aria-label="操作教學" @click="showTutorial = true" />
                            </div>
                        </div>
                    </div>

                    <div class="absolute right-2 flex flex-col gap-1.5" :class="activeStage === 'build' ? 'bottom-[152px] sm:bottom-[164px]' : 'bottom-2'">
                        <UButton v-if="activeStage !== 'done'" size="sm" color="gray" variant="solid" :icon="soundOn ? 'i-heroicons-speaker-wave' : 'i-heroicons-speaker-x-mark'" :aria-label="soundOn ? '關閉音效' : '開啟音效'" @click="soundOn = !soundOn" />
                        <UButton size="sm" color="gray" variant="solid" icon="i-heroicons-arrows-pointing-in" aria-label="重設視角" @click="scene.resetView()" />
                    </div>

                    <!-- 零件列：剪下的零件飛進來，按住拖到模型上 -->
                    <DigitalKitPartStrip
                        v-if="activeStage === 'build'"
                        class="absolute inset-x-2 bottom-2"
                        :kit="kit"
                        :parts="stripParts"
                        :thumbs="thumbs"
                        :blockers="blockers"
                        :target-id="next.kind === 'attach' ? next.partId : null"
                        :step-part-ids="stepPartIds"
                        :selected-part="selectedPart"
                        :dragging-id="dragging?.partId ?? null"
                        :empty-text="complete ? '全部零件都裝上了！' : '剪下的零件會出現在這裡'"
                        @select="selectStripPart"
                        @drag-start="startDrag"
                    />
                </template>
            </div>

            <!-- 操作面板：桌機在右側，手機是可以拉起的抽屜 -->
            <div class="max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-30 max-lg:rounded-t-2xl max-lg:bg-steel-900 max-lg:shadow-[0_-8px_24px_rgba(0,0,0,0.45)] max-lg:ring-1 max-lg:ring-white/15">
                <button
                    type="button"
                    class="flex w-full touch-none flex-col items-center gap-1 px-4 pb-1 pt-2 lg:hidden"
                    :aria-expanded="sheetOpen"
                    :aria-label="sheetOpen ? '收起操作面板' : '展開操作面板'"
                    @pointerdown="sheetPointerDown"
                    @pointerup="sheetPointerUp"
                    @keydown.enter.prevent="sheetOpen = !sheetOpen"
                    @keydown.space.prevent="sheetOpen = !sheetOpen"
                >
                    <span class="h-1.5 w-12 rounded-full bg-steel-500" aria-hidden="true" />
                    <span class="flex items-center gap-1 text-xs text-steel-300">
                        {{ KIT_STAGE_LABELS[activeStage] }}・{{ sheetOpen ? '往下拉收起' : '往上拉看更多' }}
                        <UIcon :name="sheetOpen ? 'i-heroicons-chevron-down' : 'i-heroicons-chevron-up'" class="h-4 w-4" aria-hidden="true" />
                    </span>
                </button>
                <div class="max-lg:overflow-y-auto max-lg:overscroll-contain max-lg:px-3 max-lg:pb-[max(0.75rem,env(safe-area-inset-bottom))] max-lg:transition-[max-height] max-lg:duration-200 motion-reduce:transition-none" :class="sheetOpen ? 'max-lg:max-h-[72dvh]' : 'max-lg:max-h-[30dvh]'">
                    <PanelCard class="space-y-4 max-lg:bg-transparent max-lg:p-1 max-lg:ring-0">
                        <template v-if="activeStage === 'build'">
                            <div class="flex items-center justify-between gap-2">
                                <p class="text-sm text-steel-300">
                                    已剪下 {{ summary.cutParts }}/{{ summary.totalParts }}・已組裝 {{ summary.assembledParts }}/{{ summary.totalParts }}<span v-if="summary.cutParts">・打磨 {{ summary.sandedParts }}/{{ summary.totalParts }}</span>
                                </p>
                                <button v-if="progress.mode" type="button" class="shrink-0 rounded-full bg-white/5 px-2 py-0.5 text-xs text-steel-100 ring-1 ring-white/15 hover:bg-white/10" @click="showModeChooser = true">
                                    {{ KIT_MODE_LABELS[progress.mode] }}・切換
                                </button>
                            </div>
                            <ProgressBar :value="summary.percent" :max="100" :label="`完成度 ${summary.percent}%`" track-class="bg-white/10" bar-class="bg-ochre-400" />

                            <!-- 說明書：目前步驟與插圖（這一步的零件 → 裝好後，新零件標黃） -->
                            <div v-if="progress.mode === 'manual' && currentStep" class="rounded-xl bg-main-900/60 p-3 ring-1 ring-main-500/40">
                                <p class="text-xs font-bold text-main-200">說明書 步驟 {{ currentStepIndex + 1 }}/{{ kit.steps.length }}</p>
                                <p class="mt-0.5 font-bold text-steel-50">{{ currentStep.title }}</p>
                                <p class="mt-1 text-sm text-steel-200">{{ currentStep.description }}</p>
                                <div v-if="stepImages" class="mt-2 grid grid-cols-[1fr_auto_1fr] items-center gap-1">
                                    <figure class="rounded-lg bg-steel-950/60 p-1">
                                        <img :src="stepImages.parts" :alt="`步驟 ${currentStepIndex + 1} 要用的零件`" class="aspect-[4/3] w-full object-contain">
                                        <figcaption class="text-center text-xs text-steel-200">這一步的零件</figcaption>
                                    </figure>
                                    <UIcon name="i-heroicons-arrow-right" class="h-5 w-5 text-main-200" aria-hidden="true" />
                                    <figure class="rounded-lg bg-steel-950/60 p-1">
                                        <img :src="stepImages.after" :alt="`步驟 ${currentStepIndex + 1} 裝好後的樣子，黃色是這一步裝上的零件`" class="aspect-[4/3] w-full object-contain">
                                        <figcaption class="text-center text-xs text-steel-200">裝好後（黃色）</figcaption>
                                    </figure>
                                </div>
                            </div>

                            <UButton v-if="complete" block color="primary" icon="i-heroicons-arrow-right" trailing label="組裝完成，去上色" @click="setStage('paint')" />
                            <p class="text-xs text-steel-300">選做：點模型上零件的小凸點可以打磨湯口痕，完成品更乾淨。</p>

                            <div>
                                <button type="button" class="flex w-full items-center justify-between rounded-lg px-1 py-1 text-sm font-bold text-steel-100 hover:bg-white/5" :aria-expanded="partListOpen" @click="partListOpen = !partListOpen">
                                    零件清單（也可以在這裡剪下、裝上）
                                    <UIcon :name="partListOpen ? 'i-heroicons-chevron-up' : 'i-heroicons-chevron-down'" class="h-4 w-4" aria-hidden="true" />
                                </button>
                                <CollapseSection :open="partListOpen">
                                    <DigitalKitPartTray
                                        class="pt-2"
                                        :kit="kit"
                                        :progress="progress"
                                        :step-part-ids="stepPartIds"
                                        :target-id="next.kind === 'done' ? null : next.partId"
                                        @cut-part="cutPart"
                                        @attach="attachPart"
                                        @sand="sandParts"
                                    />
                                </CollapseSection>
                            </div>
                        </template>
                        <DigitalKitPaintPanel
                            v-else-if="activeStage === 'paint'"
                            :kit="kit"
                            :progress="progress"
                            :selected-part="selectedPart"
                            :selected-zone="selectedZone"
                            @select="selectPaintTarget"
                            @paint="paintPart"
                            @paint-all="paintAll"
                            @go-stage="setStage"
                        />
                        <DigitalKitDecalPanel
                            v-else-if="activeStage === 'decal'"
                            v-model:pending-decal="pendingDecal"
                            :kit="kit"
                            :progress="progress"
                            :selected-decal="selectedDecal"
                            @update-decal="updateDecal"
                            @remove-decal="removeDecal"
                            @go-stage="setStage"
                        />
                        <DigitalKitPosePanel
                            v-else-if="activeStage === 'pose'"
                            :kit="kit"
                            :progress="progress"
                            :selected-part="selectedPart"
                            @select="partId => selectedPart = partId"
                            @pose="setPose"
                            @reset-poses="update({ poses: {} })"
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
            </div>
        </div>
        <!-- 手機版抽屜收起時的高度，讓頁面最下方的內容不會被蓋住 -->
        <div class="h-[34dvh] lg:hidden" aria-hidden="true" />

        <!-- 拖曳中的零件：跟著手指／游標，靠近安裝位置時提示放開就會裝上；沒裝上時飛回原位 -->
        <Teleport to="body">
            <div
                v-if="dragging"
                class="pointer-events-none fixed z-50 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
                :class="dragging.returning ? 'transition-all duration-200 ease-out motion-reduce:transition-none' : ''"
                :style="{ left: `${dragging.x}px`, top: `${dragging.y}px`, opacity: dragging.returning ? 0.4 : 1 }"
                aria-hidden="true"
            >
                <div class="rounded-2xl p-1 ring-2" :class="dragging.hot ? 'bg-olive-500/40 ring-olive-300' : 'bg-earth-950/70 ring-ochre-300'">
                    <img v-if="thumbs[dragging.partId]" :src="thumbs[dragging.partId]" alt="" class="h-20 w-20 object-contain">
                </div>
                <span v-if="!dragging.returning" class="mt-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-bold" :class="dragging.hot ? 'bg-olive-300 text-earth-950' : 'bg-earth-950/90 text-steel-50'">
                    {{ dragging.hot ? '放開就裝上！' : blockers[dragging.partId] ? '這個零件現在裝不上' : '拖到發光的位置' }}
                </span>
            </div>
        </Teleport>

        <DigitalKitModeChooser v-model="showModeChooser" :current="progress.mode" :dismissible="!!progress.mode" @choose="chooseMode" />
        <DigitalKitTutorialModal v-model="showTutorial" />
        <ConfirmModal v-model="showReset" title="重組這盒套件？" description="會清掉剪好的零件、組裝、上色、水貼與姿勢，從板件重新開始；公開展示頁也會一併關閉。" confirm-label="重新開始" danger @confirm="resetProgress" />
    </div>
</template>

<script setup lang="ts">
import type { DigitalKit, KitMode, KitPaint, KitPlacedDecal, KitProgress, KitStage, KitVec3 } from '~/types/digitalKit'
import {
    KIT_DECALS_MAX, KIT_MODE_LABELS, KIT_STAGE_LABELS, applyKitPaint, cloneKitProgress, createInitialKitProgress, createKitDecalUid, describeKitNextAction, gateKey, getCurrentKitStep,
    getKitAttachBlocker, getKitNextAction, getKitPartStatus, getKitStages, isKitComplete, isPartFree, summarizeKitProgress,
} from '~/utils/digitalKit'

// 數位套件工作台：剪下與組裝（同一個畫面切換板件／模型，零件列拖曳安裝）→ 上色 → 水貼 → 擺姿勢 → 完成；進度用 v-model 交給呼叫端儲存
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

const TUTORIAL_KEY = 'kit-tutorial-v1'
const NOTICE_MS = 3800
const VIEW_OPTIONS = [
    { value: 'runner', label: '板件', icon: 'i-heroicons-scissors' },
    { value: 'model', label: '模型', icon: 'i-heroicons-cube' },
] as const

const { sendToast } = useMyToast()
const soundOn = ref(true)
const sound = useKitSound(soundOn)
const selectedPart = ref<string | null>(null)
const selectedZone = ref<string | null>(null)
const selectedDecal = ref<string | null>(null)
const pendingDecal = ref<string | null>(null)
const showModeChooser = ref(!progress.value.mode)
const showTutorial = ref(false)
const showReset = ref(false)
const partListOpen = ref(false)
const sheetOpen = ref(false)

const stages = computed(() => getKitStages(props.kit))
// 沒有可動關節的套件不會有擺姿勢階段
const activeStage = computed<KitStage>(() => stages.value.includes(progress.value.stage) ? progress.value.stage : 'done')
const summary = computed(() => summarizeKitProgress(props.kit, progress.value))
const complete = computed(() => isKitComplete(props.kit, progress.value.assembled))
const currentStepIndex = computed(() => getCurrentKitStep(props.kit, progress.value.assembled))
const currentStep = computed(() => props.kit.steps[currentStepIndex.value] ?? null)
const stepPartIds = computed(() => progress.value.mode === 'manual' ? currentStep.value?.partIds ?? [] : [])
const next = computed(() => getKitNextAction(props.kit, progress.value))
const blockers = computed(() => Object.fromEntries(props.kit.parts.map(part => [part.id, getKitAttachBlocker(props.kit, progress.value, part.id)])) as Record<string, string | null>)
const findPart = (partId: string) => props.kit.parts.find(part => part.id === partId)

//還有零件在板件上就先看板件，否則看模型
const view = ref<'runner' | 'model'>(progress.value.stage === 'build' && next.value.kind === 'cut' ? 'runner' : 'model')

function update(patch: Partial<KitProgress>) {
    progress.value = { ...progress.value, ...patch }
}

function setStage(stage: KitStage) {
    if (stage === activeStage.value) return
    selectedPart.value = null
    selectedZone.value = null
    selectedDecal.value = null
    pendingDecal.value = null
    update({ stage })
}

function isStageDone(stage: KitStage) {
    if (stage === 'build') return complete.value
    if (stage === 'paint') return Object.keys(progress.value.paints).length > 0
    if (stage === 'decal') return progress.value.decals.length > 0
    if (stage === 'pose') return Object.keys(progress.value.poses).length > 0
    return false
}

function chooseMode(mode: KitMode) {
    update({ mode })
    showModeChooser.value = false
    //第一次玩跳出操作教學
    try {
        if (!localStorage.getItem(TUTORIAL_KEY)) {
            showTutorial.value = true
            localStorage.setItem(TUTORIAL_KEY, '1')
        }
    } catch {
        //無痕模式等不能用 localStorage 時就不記
    }
}

// ---------- 引導 ----------
const notice = ref('')
let noticeTimer: ReturnType<typeof setTimeout> | undefined
function showNotice(text: string) {
    notice.value = text
    clearTimeout(noticeTimer)
    noticeTimer = setTimeout(() => { notice.value = '' }, NOTICE_MS)
}
onBeforeUnmount(() => clearTimeout(noticeTimer))

const guideText = computed(() => describeKitNextAction(props.kit, next.value))
const guideIcon = computed(() => ({ cut: 'i-heroicons-scissors', attach: 'i-heroicons-cursor-arrow-ripple', done: 'i-heroicons-sparkles' })[next.value.kind])
const guideAction = computed(() => {
    if (next.value.kind === 'done') return { label: '去上色', run: () => setStage('paint') }
    if (next.value.kind === 'cut' && view.value === 'model') return { label: '去板件剪', run: () => { view.value = 'runner' } }
    if (next.value.kind === 'attach' && view.value === 'runner') return { label: '看模型', run: () => { view.value = 'model' } }
    return null
})

// 點到板件上的零件本體時，把它的湯口閃給使用者看
const focusOverride = ref<string | null>(null)
const focusPart = computed(() => {
    const override = focusOverride.value ? findPart(focusOverride.value) : null
    if (override && getKitPartStatus(override, progress.value) === 'runner') return override.id
    return next.value.kind === 'cut' ? next.value.partId : null
})
function pickRunnerPart(partId: string) {
    const part = findPart(partId)
    if (!part) return
    focusOverride.value = partId
    showNotice(`要剪斷 ${part.code} 旁邊閃爍的細條（湯口）才能取下`)
}

// ---------- 剪湯口 ----------
function cutGates(keys: string[]) {
    const before = new Set(progress.value.cutGates)
    const added = keys.filter(key => !before.has(key))
    if (!added.length) return
    const cutGates = [...progress.value.cutGates, ...added]
    sound.snip()
    const freed = props.kit.parts.filter(part => !isPartFree(part, before) && isPartFree(part, cutGates))
    update({ cutGates })
    if (!freed.length) return
    setTimeout(sound.pop, 140)
    notice.value = ''
    if (cutGates.length === props.kit.parts.reduce((sum, part) => sum + part.gates.length, 0)) {
        sendToast({ id: 'kit-all-cut', title: '零件全部剪下來了！把零件列的零件拖到模型上', color: 'green', icon: 'i-heroicons-sparkles' })
    }
}
// 鍵盤或湯口太小點不到時：一次剪斷這個零件的所有湯口
function cutPart(partId: string) {
    const part = findPart(partId)
    if (part) cutGates(part.gates.map((_, index) => gateKey(part.id, index)))
}

// ---------- 打磨（選做）：已剪下的零件才能打磨，打磨後完成品上不會留下湯口痕 ----------
function sandParts(partIds: string[]) {
    const sanded = new Set(progress.value.sanded)
    const added = props.kit.parts
        .filter(part => partIds.includes(part.id) && !sanded.has(part.id) && isPartFree(part, progress.value.cutGates))
        .map(part => part.id)
    if (!added.length) return
    sound.sand()
    update({ sanded: [...progress.value.sanded, ...added] })
}

// ---------- 組裝 ----------
// 零件列：已剪下、還沒裝上；下一步要裝的排第一，說明書這一步的零件排前面
const stripParts = computed(() => {
    const target = next.value.kind === 'attach' ? next.value.partId : null
    const rank = (partId: string) => partId === target ? 0 : stepPartIds.value.includes(partId) ? 1 : 2
    return props.kit.parts
        .filter(part => getKitPartStatus(part, progress.value) === 'free')
        .sort((a, b) => rank(a.id) - rank(b.id))
})

function selectStripPart(partId: string) {
    if (selectedPart.value === partId) {
        selectedPart.value = null
        return
    }
    selectedPart.value = partId
    view.value = 'model'
    const blocker = blockers.value[partId]
    if (blocker) showNotice(blocker)
}

function attachPart(partId: string) {
    const blocker = getKitAttachBlocker(props.kit, progress.value, partId)
    if (blocker) {
        showNotice(blocker)
        return
    }
    const assembled = [...progress.value.assembled, partId]
    selectedPart.value = null
    notice.value = ''
    sound.click()
    update({ assembled })
    if (isKitComplete(props.kit, assembled)) sendToast({ id: 'kit-assembled', title: '組裝完成！接下來可以上色、貼水貼', color: 'green', icon: 'i-heroicons-sparkles' })
}

// 拖曳安裝：從零件列拖出來後跟著指標移動，放開時在安裝位置附近就裝上，否則飛回零件列並說明原因
const dragging = ref<{ partId: string, pointerId: number, x: number, y: number, origin: { x: number, y: number }, hot: boolean, returning: boolean } | null>(null)
let returnTimer: ReturnType<typeof setTimeout> | undefined

function startDrag(payload: { partId: string, pointerId: number, clientX: number, clientY: number, rect: DOMRect }) {
    clearTimeout(returnTimer)
    dragging.value = {
        partId: payload.partId,
        pointerId: payload.pointerId,
        x: payload.clientX,
        y: payload.clientY,
        origin: { x: payload.rect.left + payload.rect.width / 2, y: payload.rect.top + payload.rect.height / 2 },
        hot: false,
        returning: false,
    }
    selectedPart.value = payload.partId
    view.value = 'model'
    window.addEventListener('pointermove', moveDrag)
    window.addEventListener('pointerup', endDrag)
    window.addEventListener('pointercancel', endDrag)
}

function moveDrag(event: PointerEvent) {
    const drag = dragging.value
    if (!drag || drag.returning || event.pointerId !== drag.pointerId) return
    drag.x = event.clientX
    drag.y = event.clientY
    drag.hot = !blockers.value[drag.partId] && scene.isNearGhost(event.clientX, event.clientY)
    scene.setGhostHot(drag.hot)
}

function stopDragListeners() {
    window.removeEventListener('pointermove', moveDrag)
    window.removeEventListener('pointerup', endDrag)
    window.removeEventListener('pointercancel', endDrag)
}

function endDrag(event: PointerEvent) {
    const drag = dragging.value
    if (!drag || event.pointerId !== drag.pointerId) return
    stopDragListeners()
    scene.setGhostHot(false)
    if (event.type === 'pointerup' && drag.hot) {
        dragging.value = null
        attachPart(drag.partId)
        return
    }
    if (event.type === 'pointerup') showNotice(blockers.value[drag.partId] ?? '要放到模型上發光的位置才會裝上，再試一次')
    drag.returning = true
    drag.x = drag.origin.x
    drag.y = drag.origin.y
    returnTimer = setTimeout(() => { dragging.value = null }, 220)
}
onBeforeUnmount(() => {
    stopDragListeners()
    clearTimeout(returnTimer)
})

// 安裝位置：拖曳中的零件 → 選取的零件 → 引導下一步要裝的零件
const ghostPart = computed(() => {
    if (activeStage.value !== 'build') return null
    return dragging.value?.partId ?? selectedPart.value ?? (next.value.kind === 'attach' ? next.value.partId : null)
})

// ---------- 上色 ----------
function selectPaintTarget(partId: string | null, zoneId: string | null) {
    selectedPart.value = partId
    selectedZone.value = partId && findPart(partId)?.zones?.some(zone => zone.id === zoneId) ? zoneId : null
}
function paintPart(partId: string, zoneId: string | null, paint: KitPaint | null) {
    update({ paints: applyKitPaint(progress.value.paints, partId, zoneId, paint) })
}
function paintAll(paint: KitPaint) {
    let paints = progress.value.paints
    for (const partId of progress.value.assembled) paints = applyKitPaint(paints, partId, null, paint)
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

// ---------- 擺姿勢 ----------
function setPose(partId: string, angle: number) {
    const poses = { ...progress.value.poses }
    if (angle) poses[partId] = angle
    else delete poses[partId]
    update({ poses })
}

// ---------- 3D 畫面 ----------
const canvasHost = ref<HTMLElement | null>(null)
const scene = useKitScene(canvasHost, () => props.kit, {
    onGateCut: key => cutGates([key]),
    onRunnerPartPick: pickRunnerPart,
    onGhostPick: attachPart,
    onPartPick: (partId, zone) => {
        if (activeStage.value === 'paint') selectPaintTarget(partId, zone)
        else selectedPart.value = partId
    },
    onSurfacePick: placeDecal,
    onNubPick: partId => sandParts([partId]),
    onDecalPick: (uid) => {
        selectedDecal.value = uid
        if (uid) pendingDecal.value = null
    },
    onPoseChange: (partId, angle) => {
        selectedPart.value = partId
        setPose(partId, angle)
    },
})
const sceneError = scene.error

// 零件縮圖與說明書插圖：3D 畫面建好後才畫得出來
const thumbs = ref<Record<string, string>>({})
watch(scene.ready, (ready) => {
    if (!ready) return
    thumbs.value = Object.fromEntries(props.kit.parts.flatMap((part) => {
        const url = scene.renderPartThumbnail(part.id)
        return url ? [[part.id, url]] : []
    }))
}, { immediate: true })
const stepImages = ref<{ parts: string, after: string } | null>(null)
watch([scene.ready, currentStepIndex, () => progress.value.mode], ([ready, index, mode]) => {
    stepImages.value = ready && mode === 'manual' && index >= 0 ? scene.renderStepImages(index) : null
}, { immediate: true })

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
    selectedZone.value = null
    selectedDecal.value = null
    pendingDecal.value = null
    view.value = 'runner'
    showReset.value = false
    showModeChooser.value = true
}

// 3D 畫面跟著進度與選取更新（傳複本，避免把響應式物件交給 Three.js）
watchEffect(() => {
    const ghost = ghostPart.value
    scene.update({
        stage: activeStage.value,
        progress: cloneKitProgress(progress.value),
        view: view.value,
        focusPart: focusPart.value,
        selectedPart: activeStage.value === 'build' ? ghost : selectedPart.value,
        selectedZone: selectedZone.value,
        selectedDecal: selectedDecal.value,
        showGhost: !!ghost && !blockers.value[ghost],
    })
})

// 手機抽屜：把手往上拉展開、往下拉收起，點一下切換
let sheetStartY: number | null = null
function sheetPointerDown(event: PointerEvent) {
    sheetStartY = event.clientY
}
function sheetPointerUp(event: PointerEvent) {
    if (sheetStartY === null) return
    const delta = event.clientY - sheetStartY
    sheetStartY = null
    if (delta < -20) sheetOpen.value = true
    else if (delta > 20) sheetOpen.value = false
    else sheetOpen.value = !sheetOpen.value
}

const hint = computed(() => {
    switch (activeStage.value) {
        case 'paint': return progress.value.assembled.length ? (selectedPart.value ? '' : '點模型上的零件來上色，會直接選到點到的那一區') : ''
        case 'decal':
            if (pendingDecal.value) return '點模型表面，把水貼貼上去'
            return progress.value.assembled.length ? '從水貼紙選一張，或點已貼上的水貼調整' : ''
        case 'pose': return '按住可動的零件左右或上下拖曳擺姿勢'
        case 'done': return '單指拖曳旋轉・雙指或滾輪縮放'
        default: return ''
    }
})
const sceneLabel = computed(() => `${props.kit.title} 3D 畫面：${KIT_STAGE_LABELS[activeStage.value]}，可拖曳旋轉、雙指或滾輪縮放`)
const saveText = computed(() => ({ idle: '', saving: '儲存中…', saved: '已自動儲存', error: '儲存失敗，稍後自動重試', stopped: props.stoppedText })[props.saveStatus])
</script>
