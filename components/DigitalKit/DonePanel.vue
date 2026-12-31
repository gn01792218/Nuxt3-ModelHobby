<template>
    <div class="space-y-4">
        <template v-if="complete">
            <div class="rounded-xl bg-ochre-400/15 p-3 ring-1 ring-ochre-300/50">
                <p class="flex items-center gap-1.5 font-bold text-ochre-200"><UIcon name="i-heroicons-trophy" class="h-5 w-5" aria-hidden="true" />完成了！</p>
                <p class="mt-1 text-sm text-steel-100">轉到喜歡的角度，下載一張完成圖留念吧。</p>
            </div>
            <!-- 湯口痕：打磨是選做，提醒一下還有幾個零件沒磨 -->
            <p v-if="unsandedIds.length" class="text-sm text-steel-200">
                還有 {{ unsandedIds.length }} 個零件留著湯口痕（選做）。
                <button type="button" class="text-ochre-300 underline" @click="emit('sand', unsandedIds)">全部打磨</button>
            </p>
            <p v-else class="flex items-center gap-1 text-sm text-olive-300"><UIcon name="i-heroicons-check-badge" class="h-5 w-5" aria-hidden="true" />湯口痕全部打磨乾淨，細節滿分！</p>
            <div class="grid grid-cols-2 gap-2">
                <UButton block color="primary" icon="i-heroicons-arrow-down-tray" label="下載完成圖" @click="emit('download')" />
                <UButton block color="primary" variant="soft" icon="i-heroicons-share" label="分享完成圖" @click="emit('shareImage')" />
            </div>

            <!-- 公開展示頁：收禮者自己決定要不要開 -->
            <div v-if="shareable" class="space-y-2 rounded-xl bg-white/5 p-3 ring-1 ring-white/10">
                <UToggle :model-value="!!shareToken" :loading="shareBusy" :disabled="shareBusy" aria-label="公開展示頁" @update:model-value="value => emit('share', value)" />
                <span class="ml-2 align-middle text-sm font-bold text-steel-50">公開展示頁</span>
                <p class="text-xs text-steel-300">開啟後拿到連結的人都能旋轉觀看這件作品，頁面上會顯示你在會員資料設定的暱稱（沒設定就不顯示）；關閉後舊連結失效。</p>
                <div v-if="shareUrl" class="flex gap-2">
                    <UInput :model-value="shareUrl" readonly class="min-w-0 flex-1" aria-label="展示頁連結" />
                    <UButton color="gray" icon="i-heroicons-clipboard-document" label="複製" @click="copyText(shareUrl)" />
                </div>
            </div>
            <div class="flex flex-wrap gap-2">
                <UButton size="sm" color="gray" variant="soft" icon="i-heroicons-swatch" label="改配色" @click="emit('goStage', 'paint')" />
                <UButton size="sm" color="gray" variant="soft" icon="i-heroicons-sparkles" label="改水貼" @click="emit('goStage', 'decal')" />
                <UButton v-if="getKitJointParts(kit).length" size="sm" color="gray" variant="soft" icon="i-heroicons-hand-raised" label="改姿勢" @click="emit('goStage', 'pose')" />
            </div>
        </template>
        <p v-else class="rounded-lg bg-white/5 p-3 text-sm text-steel-100">
            還有 {{ kit.parts.length - progress.assembled.length }} 個零件沒裝上，
            <button type="button" class="text-ochre-300 underline" @click="emit('goStage', 'build')">繼續組裝</button>。
        </p>
        <UButton size="sm" color="gray" variant="soft" icon="i-heroicons-arrow-path" label="重組（從板件重新開始）" @click="emit('reset')" />
    </div>
</template>

<script setup lang="ts">
import type { DigitalKit, KitProgress, KitStage } from '~/types/digitalKit'
import { getKitJointParts, isKitComplete } from '~/utils/digitalKit'

// 完成面板：下載完成圖、開關公開展示頁、回去改配色、水貼與姿勢、重組
const props = defineProps<{ kit: DigitalKit, progress: KitProgress, shareable: boolean, shareToken: string | null, shareBusy: boolean }>()
const emit = defineEmits<{ download: [], shareImage: [], sand: [partIds: string[]], share: [enabled: boolean], reset: [], goStage: [stage: KitStage] }>()

const { copyText } = useCopyText()
const complete = computed(() => isKitComplete(props.kit, props.progress.assembled))
const unsandedIds = computed(() => props.kit.parts.filter(part => !props.progress.sanded.includes(part.id)).map(part => part.id))
const shareUrl = computed(() => props.shareToken && import.meta.client ? `${window.location.origin}/kit/${props.shareToken}` : '')
</script>
