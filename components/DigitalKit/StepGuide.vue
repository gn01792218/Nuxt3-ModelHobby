<template>
    <div class="space-y-2">
        <p class="text-xs font-bold text-main-700 dark:text-main-200">說明書 步驟 {{ stepIndex + 1 }}/{{ kit.steps.length }}</p>
        <p class="font-bold text-steel-900 dark:text-steel-50">{{ step.title }}</p>
        <p class="text-sm text-steel-700 dark:text-steel-200">{{ step.description }}</p>
        <div v-if="images" class="grid grid-cols-[1fr_auto_1fr] items-center gap-1">
            <figure class="rounded-lg bg-steel-900 p-1">
                <img :src="images.parts" :alt="`步驟 ${stepIndex + 1} 要用的零件`" class="aspect-[4/3] w-full object-contain">
                <figcaption class="text-center text-xs text-steel-200">這一步的零件</figcaption>
            </figure>
            <UIcon name="i-heroicons-arrow-right" class="h-5 w-5 text-main-600 dark:text-main-200" aria-hidden="true" />
            <figure class="rounded-lg bg-steel-900 p-1">
                <img :src="images.after" :alt="`步驟 ${stepIndex + 1} 裝好後的樣子，黃色是這一步裝上的零件`" class="aspect-[4/3] w-full object-contain">
                <figcaption class="text-center text-xs text-steel-200">裝好後（黃色）</figcaption>
            </figure>
        </div>
    </div>
</template>

<script setup lang="ts">
import type { DigitalKit, KitStep } from '~/types/digitalKit'

// 說明書模式目前步驟的內容（說明＋這一步的零件 → 裝好後的對照圖，圖由 3D 畫面產生）；放在工作台的「說明書」按鈕彈出框裡，跟著淺色/深色模式
defineProps<{ kit: DigitalKit, step: KitStep, stepIndex: number, images: { parts: string, after: string } | null }>()
</script>
