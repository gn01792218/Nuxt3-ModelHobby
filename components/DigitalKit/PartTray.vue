<template>
    <div class="space-y-3">
        <template v-if="stage === 'cut'">
            <p class="text-sm text-steel-200">在畫面上點湯口剪斷；湯口太小點不到時，也可以按零件旁的「剪下」一次剪完。剪下的零件可以選擇打磨湯口痕，完成品會更乾淨。</p>
            <section v-for="runner in kit.runners" :key="runner.id" :aria-label="runner.label">
                <h3 class="mb-1.5 flex items-center gap-2 text-sm font-bold text-steel-100">
                    <span class="h-3 w-3 rounded-full ring-1 ring-white/40" :style="{ backgroundColor: runner.color }" aria-hidden="true" />
                    {{ runner.label }}
                </h3>
                <ul class="space-y-1.5">
                    <li v-for="part in partsOf(runner.id)" :key="part.id" class="flex items-center gap-2 rounded-lg px-2 py-1.5" :class="stepPartIds.includes(part.id) ? 'bg-main-900/60 ring-1 ring-main-400/60' : 'bg-white/5'">
                        <span class="w-7 shrink-0 font-mono text-xs font-bold text-ochre-300">{{ part.code }}</span>
                        <span class="min-w-0 flex-1 text-sm text-steel-50">{{ part.name }}</span>
                        <template v-if="statusOf(part) !== 'runner'">
                            <span class="text-xs text-steel-300">{{ statusOf(part) === 'assembled' ? '已組裝' : '已剪下' }}</span>
                            <span v-if="isSanded(part.id)" class="text-xs text-olive-300">已打磨</span>
                            <UButton v-else size="2xs" color="gray" variant="soft" icon="i-heroicons-sparkles" label="打磨" :aria-label="`打磨 ${part.code} ${part.name} 的湯口痕`" @click="emit('sand', [part.id])" />
                        </template>
                        <template v-else>
                            <span class="text-xs text-steel-300">湯口 {{ cutCount(part) }}/{{ part.gates.length }}</span>
                            <UButton size="2xs" color="gray" variant="soft" icon="i-heroicons-scissors" label="剪下" :aria-label="`剪下 ${part.code} ${part.name}`" @click="emit('cutPart', part.id)" />
                        </template>
                    </li>
                </ul>
            </section>
            <button v-if="unsandedIds.length > 1" type="button" class="text-xs text-ochre-300 underline" @click="emit('sand', unsandedIds)">剪下的零件全部打磨（{{ unsandedIds.length }} 個）</button>
            <UButton v-if="summaryFree" block color="primary" icon="i-heroicons-arrow-right" trailing label="去組裝" @click="emit('goStage', 'build')" />
        </template>

        <template v-else>
            <p v-if="!trayParts.length && !runnerParts.length" class="rounded-lg bg-white/5 p-3 text-sm text-steel-100">
                全部零件都裝上了！<button type="button" class="text-ochre-300 underline" @click="emit('goStage', 'paint')">去上色</button>
            </p>
            <template v-else>
                <h3 class="text-sm font-bold text-steel-100">零件盤</h3>
                <p v-if="!trayParts.length" class="rounded-lg bg-white/5 p-3 text-sm text-steel-200">
                    零件盤是空的，先<button type="button" class="text-ochre-300 underline" @click="emit('goStage', 'cut')">剪下零件</button>。
                </p>
                <ul v-else class="grid grid-cols-2 gap-2">
                    <li v-for="part in trayParts" :key="part.id">
                        <button
                            type="button"
                            class="w-full rounded-xl p-2 text-left ring-1 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300 motion-reduce:transition-none"
                            :class="selectedPart === part.id ? 'bg-ochre-400/20 ring-ochre-300' : blockerOf(part.id) ? 'bg-white/5 ring-white/10 opacity-70' : 'bg-white/5 ring-white/15 hover:bg-white/10'"
                            :aria-pressed="selectedPart === part.id"
                            @click="emit('select', part.id)"
                        >
                            <span class="flex items-center gap-1.5">
                                <span class="h-3 w-3 shrink-0 rounded-full ring-1 ring-white/40" :style="{ backgroundColor: runnerColor(part.runner) }" aria-hidden="true" />
                                <span class="font-mono text-xs font-bold text-ochre-300">{{ part.code }}</span>
                                <span v-if="stepPartIds.includes(part.id)" class="ml-auto rounded bg-main-500 px-1 text-xs text-white">這一步</span>
                            </span>
                            <span class="mt-1 block text-sm font-bold text-steel-50">{{ part.name }}</span>
                            <span class="block text-xs" :class="isSanded(part.id) ? 'text-olive-300' : 'text-steel-300'">{{ isSanded(part.id) ? '已打磨' : '有湯口痕' }}</span>
                        </button>
                    </li>
                </ul>
                <!-- 選取的零件：說明能不能裝、裝不上的原因 -->
                <div v-if="selected" class="rounded-xl bg-white/5 p-3 text-sm ring-1 ring-white/10" aria-live="polite">
                    <p v-if="selectedBlocker" class="text-ochre-200">{{ selectedBlocker }}</p>
                    <template v-else>
                        <p class="text-steel-100">點模型上<span class="font-bold text-ochre-300">發光</span>的位置，把「{{ selected.name }}」裝上去。</p>
                        <button type="button" class="mt-1 text-xs text-steel-300 underline" @click="emit('attach', selected.id)">或按這裡直接裝上</button>
                    </template>
                    <template v-if="!isSanded(selected.id)">
                        <button type="button" class="mt-1 block text-xs text-ochre-300 underline" @click="emit('sand', [selected.id])">打磨湯口痕（選做）</button>
                    </template>
                </div>
                <p v-if="runnerParts.length" class="text-xs text-steel-300">
                    還在板件上：{{ runnerParts.map(part => part.code).join('、') }}
                    <button type="button" class="ml-1 text-ochre-300 underline" @click="emit('goStage', 'cut')">去剪</button>
                </p>
            </template>
        </template>
    </div>
</template>

<script setup lang="ts">
import type { DigitalKit, KitPart, KitProgress, KitStage } from '~/types/digitalKit'
import { gateKey, getKitAttachBlocker, getKitPartStatus } from '~/utils/digitalKit'

// 工作台的零件清單：剪零件階段列出板件上的零件與湯口進度，組裝階段是已剪下的零件盤
const props = defineProps<{
    kit: DigitalKit
    progress: KitProgress
    stage: KitStage
    stepPartIds: string[] // 說明書模式這一步要用的零件
    selectedPart: string | null
}>()
const emit = defineEmits<{ cutPart: [partId: string], select: [partId: string], attach: [partId: string], sand: [partIds: string[]], goStage: [stage: KitStage] }>()

const statusOf = (part: KitPart) => getKitPartStatus(part, props.progress)
const partsOf = (runnerId: string) => props.kit.parts.filter(part => part.runner === runnerId)
const cutCount = (part: KitPart) => part.gates.filter((_, index) => props.progress.cutGates.includes(gateKey(part.id, index))).length
const runnerColor = (runnerId: string) => props.kit.runners.find(runner => runner.id === runnerId)?.color
const blockerOf = (partId: string) => getKitAttachBlocker(props.kit, props.progress, partId)
const isSanded = (partId: string) => props.progress.sanded.includes(partId)
const unsandedIds = computed(() => props.kit.parts.filter(part => statusOf(part) !== 'runner' && !isSanded(part.id)).map(part => part.id))

const summaryFree = computed(() => props.kit.parts.some(part => statusOf(part) === 'free'))
// 說明書模式把這一步的零件排前面
const trayParts = computed(() => props.kit.parts
    .filter(part => statusOf(part) === 'free')
    .sort((a, b) => Number(props.stepPartIds.includes(b.id)) - Number(props.stepPartIds.includes(a.id))))
const runnerParts = computed(() => props.kit.parts.filter(part => statusOf(part) === 'runner'))
const selected = computed(() => props.kit.parts.find(part => part.id === props.selectedPart) ?? null)
const selectedBlocker = computed(() => selected.value ? blockerOf(selected.value.id) : null)
</script>
