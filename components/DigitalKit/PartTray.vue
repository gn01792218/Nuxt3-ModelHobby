<template>
    <div class="space-y-3">
        <section v-for="runner in kit.runners" :key="runner.id" :aria-label="runner.label">
            <h3 class="mb-1.5 flex items-center gap-2 text-sm font-bold text-steel-100">
                <span class="h-3 w-3 rounded-full ring-1 ring-white/40" :style="{ backgroundColor: runner.color }" aria-hidden="true" />
                {{ runner.label }}
            </h3>
            <ul class="space-y-1.5">
                <li
                    v-for="part in partsOf(runner.id)"
                    :key="part.id"
                    class="flex items-center gap-2 rounded-lg px-2 py-1.5"
                    :class="part.id === targetId ? 'bg-ochre-400/15 ring-1 ring-ochre-300/60' : stepPartIds.includes(part.id) ? 'bg-main-900/60 ring-1 ring-main-400/60' : 'bg-white/5'"
                >
                    <span class="w-7 shrink-0 font-mono text-xs font-bold text-ochre-300">{{ part.code }}</span>
                    <span class="min-w-0 flex-1 text-sm text-steel-50">{{ part.name }}</span>
                    <template v-if="statusOf(part) === 'runner'">
                        <span class="text-xs text-steel-300">湯口 {{ cutCount(part) }}/{{ part.gates.length }}</span>
                        <UButton size="2xs" color="gray" variant="soft" icon="i-heroicons-scissors" label="剪下" :aria-label="`剪下 ${part.code} ${part.name}`" @click="emit('cutPart', part.id)" />
                    </template>
                    <template v-else>
                        <span v-if="statusOf(part) === 'assembled'" class="text-xs text-olive-300">已組裝</span>
                        <UButton v-else size="2xs" color="primary" variant="soft" icon="i-heroicons-wrench" label="裝上" :aria-label="`裝上 ${part.code} ${part.name}`" @click="emit('attach', part.id)" />
                        <span v-if="isSanded(part.id)" class="text-xs text-olive-300">已打磨</span>
                        <UButton v-else size="2xs" color="gray" variant="soft" icon="i-heroicons-sparkles" label="打磨" :aria-label="`打磨 ${part.code} ${part.name} 的湯口痕`" @click="emit('sand', [part.id])" />
                    </template>
                </li>
            </ul>
        </section>
        <button v-if="unsandedIds.length > 1" type="button" class="text-xs text-ochre-300 underline" @click="emit('sand', unsandedIds)">剪下的零件全部打磨（{{ unsandedIds.length }} 個）</button>
    </div>
</template>

<script setup lang="ts">
import type { DigitalKit, KitPart, KitProgress } from '~/types/digitalKit'
import { gateKey, getKitPartStatus } from '~/utils/digitalKit'

// 零件清單：依板件列出每個零件的狀態，可以直接剪下、裝上、打磨（鍵盤操作或點不到 3D 畫面時用）
const props = defineProps<{
    kit: DigitalKit
    progress: KitProgress
    stepPartIds: string[] // 說明書目前這一步要用的零件
    targetId: string | null // 引導下一步的零件
}>()
const emit = defineEmits<{ cutPart: [partId: string], attach: [partId: string], sand: [partIds: string[]] }>()

const statusOf = (part: KitPart) => getKitPartStatus(part, props.progress)
const partsOf = (runnerId: string) => props.kit.parts.filter(part => part.runner === runnerId)
const cutCount = (part: KitPart) => part.gates.filter((_, index) => props.progress.cutGates.includes(gateKey(part.id, index))).length
const isSanded = (partId: string) => props.progress.sanded.includes(partId)
const unsandedIds = computed(() => props.kit.parts.filter(part => statusOf(part) !== 'runner' && !isSanded(part.id)).map(part => part.id))
</script>
