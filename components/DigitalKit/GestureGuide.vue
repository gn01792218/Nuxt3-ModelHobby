<template>
    <dl class="space-y-2">
        <div v-for="item in GESTURES" :key="item.action" class="flex items-start gap-3 rounded-lg p-2" :class="tone === 'dark' ? 'bg-white/5' : 'bg-steel-50 dark:bg-white/5'">
            <UIcon :name="item.icon" class="mt-0.5 h-6 w-6 shrink-0" :class="tone === 'dark' ? 'text-ochre-300' : 'text-earth-600 dark:text-ochre-300'" aria-hidden="true" />
            <div class="min-w-0">
                <dt class="text-sm font-bold" :class="tone === 'dark' ? 'text-steel-50' : 'text-steel-900 dark:text-steel-50'">{{ item.action }}</dt>
                <dd class="text-sm" :class="tone === 'dark' ? 'text-steel-200' : 'text-steel-600 dark:text-steel-300'">
                    <span class="whitespace-nowrap">手機：{{ item.touch }}</span>
                    <span aria-hidden="true">・</span>
                    <span class="whitespace-nowrap">電腦：{{ item.mouse }}</span>
                </dd>
            </div>
        </div>
    </dl>
</template>

<script setup lang="ts">
// 3D 畫面的基本手勢說明（操作教學與畫面上的「手勢」按鈕共用）；tone 依底色選：dark 用在固定深色的工作台，adaptive 用在跟著淺色/深色模式的彈窗
withDefaults(defineProps<{ tone?: 'dark' | 'adaptive' }>(), { tone: 'adaptive' })

const GESTURES = [
    { action: '移動板件（看上下左右的板件）', icon: 'i-heroicons-hand-raised', touch: '單指拖曳', mouse: '按住左鍵拖曳' },
    { action: '旋轉模型', icon: 'i-heroicons-arrow-path', touch: '單指拖曳', mouse: '按住左鍵拖曳' },
    { action: '放大縮小', icon: 'i-heroicons-magnifying-glass-plus', touch: '雙指捏合／張開', mouse: '滾輪' },
    { action: '移動模型畫面', icon: 'i-heroicons-arrows-up-down', touch: '雙指一起拖曳', mouse: '按住右鍵拖曳' },
    { action: '回到預設角度', icon: 'i-heroicons-viewfinder-circle', touch: '按右下角的按鈕', mouse: '按右下角的按鈕' },
]
</script>
