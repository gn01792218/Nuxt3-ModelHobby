<template>
    <!-- 後台頁面共用：store 先有的是公開版模型清單（沒有進價、也缺沒公開的模型），站長完整版載入前顯示骨架，不渲染用公開清單算出的錯誤內容 -->
    <slot v-if="ownerModelsLoaded" />
    <div v-else-if="ownerModelsFailed" class="py-20 text-center text-steel-300" role="alert">
        <p class="mb-4">模型資料載入失敗，請稍後再試。</p>
        <UButton label="重新載入" color="primary" icon="i-heroicons-arrow-path" @click="loadOwnerModels" />
    </div>
    <div v-else role="status" aria-live="polite" class="space-y-4">
        <span class="sr-only">模型資料載入中…</span>
        <div class="space-y-2" aria-hidden="true">
            <USkeleton v-for="width in ['w-48', 'w-64', 'w-40', 'w-56']" :key="width" class="h-4" :class="width" :ui="skeletonUi" />
        </div>
        <USkeleton class="h-10 w-full" :ui="skeletonUi" aria-hidden="true" />
        <div class="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4" aria-hidden="true">
            <USkeleton v-for="n in 8" :key="n" class="h-72" :ui="skeletonUi" />
        </div>
    </div>
</template>

<script setup lang="ts">
const { ownerModelsLoaded, ownerModelsFailed, loadOwnerModels } = useFetchMyModels()
//底色改用專案色階；減少動態效果時停用閃爍
const skeletonUi = { base: 'animate-pulse motion-reduce:animate-none', background: 'bg-steel-800', strategy: 'override' } as const
</script>
