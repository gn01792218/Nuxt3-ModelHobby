<template>
    <div class="space-y-2">
        <div class="flex items-center justify-between gap-2">
            <p class="text-xs font-bold text-main-700 dark:text-main-200">說明書 步驟 {{ index + 1 }}/{{ kit.steps.length }}</p>
            <span v-if="stepDone" class="inline-flex items-center gap-0.5 rounded bg-olive-100 px-1.5 py-0.5 text-xs font-bold text-olive-800 dark:bg-olive-400/20 dark:text-olive-200">
                <UIcon name="i-heroicons-check-16-solid" class="h-3.5 w-3.5" aria-hidden="true" />已裝好
            </span>
            <span v-else-if="index === currentIndex" class="rounded bg-ochre-100 px-1.5 py-0.5 text-xs font-bold text-earth-800 dark:bg-ochre-400/20 dark:text-ochre-200">目前這一步</span>
        </div>
        <p class="font-bold text-steel-900 dark:text-steel-50">{{ step.title }}</p>
        <p class="text-sm text-steel-700 dark:text-steel-200">{{ step.description }}</p>
        <div class="grid grid-cols-[1fr_auto_1fr] items-center gap-1">
            <figure class="rounded-lg bg-steel-900 p-1">
                <img v-if="stepImages" :src="stepImages.parts" :alt="`步驟 ${index + 1} 要用的零件`" class="aspect-[4/3] w-full object-contain">
                <div v-else class="aspect-[4/3] w-full" aria-hidden="true" />
                <figcaption class="text-center text-xs text-steel-200">這一步的零件</figcaption>
            </figure>
            <UIcon name="i-heroicons-arrow-right" class="h-5 w-5 text-main-600 dark:text-main-200" aria-hidden="true" />
            <figure class="rounded-lg bg-steel-900 p-1">
                <img v-if="stepImages" :src="stepImages.after" :alt="`步驟 ${index + 1} 裝好後的樣子，黃色是這一步裝上的零件`" class="aspect-[4/3] w-full object-contain">
                <div v-else class="aspect-[4/3] w-full" aria-hidden="true" />
                <figcaption class="text-center text-xs text-steel-200">裝好後（黃色）</figcaption>
            </figure>
        </div>
        <p class="text-xs text-steel-600 dark:text-steel-300">發光提示照說明書的順序，想先裝哪個也可以。</p>
        <!-- 翻頁：可以先看後面的步驟，離開目前步驟時帶「回到目前步驟」 -->
        <div class="flex items-center justify-between gap-2 pt-1">
            <UButton size="xs" color="gray" variant="ghost" icon="i-heroicons-chevron-left" label="上一步" :disabled="index === 0" @click="index--" />
            <button
                v-if="currentIndex >= 0 && index !== currentIndex"
                type="button"
                class="rounded-full bg-main-100 px-2.5 py-1 text-xs font-bold text-main-800 hover:bg-main-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-main-400 dark:bg-main-400/20 dark:text-main-100 dark:hover:bg-main-400/30"
                @click="index = currentIndex"
            >
                回到目前步驟
            </button>
            <UButton size="xs" color="gray" variant="ghost" trailing icon="i-heroicons-chevron-right" label="下一步" :disabled="index === kit.steps.length - 1" @click="index++" />
        </div>
    </div>
</template>

<script setup lang="ts">
import type { KitStepImages } from '~/composables/useKitScene'
import type { DigitalKit } from '~/types/digitalKit'

// 說明書（放在工作台的「說明書」按鈕彈出框裡，跟著淺色/深色模式）：打開時停在目前步驟（全部裝完停在最後一步），可以前後翻看每一步的說明與對照圖；
// 對照圖由 3D 畫面產生，翻到哪一步才請工作台畫（view 事件），畫好前先留空
const props = defineProps<{
    kit: DigitalKit
    currentIndex: number // 目前步驟，全部裝完是 -1
    assembled: string[]
    images: Record<number, KitStepImages>
}>()
const emit = defineEmits<{ view: [index: number] }>()

const index = ref(props.currentIndex >= 0 ? props.currentIndex : props.kit.steps.length - 1)
const step = computed(() => props.kit.steps[index.value]!)
const stepImages = computed(() => props.images[index.value] ?? null)
const stepDone = computed(() => step.value.partIds.every(id => props.assembled.includes(id)))
watch(index, value => emit('view', value), { immediate: true })
</script>
