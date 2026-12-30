<template>
    <!-- 最外層要是單一元素：版面的內距 class 由 NuxtPage 傳進來，直接用 OwnerDataGate（沒有單一根元素）當最外層會遺失 -->
    <main>
        <nav class="mb-4 flex flex-wrap items-center justify-between gap-2" aria-label="頁面操作">
            <UButton to="/User/MyModel" label="我的模型" icon="i-heroicons-arrow-left" color="white" variant="link" :padded="false" class="text-main-100 hover:text-white dark:text-main-100" />
            <UButton :to="`/Gallery/${modelId}`" label="看展示頁" icon="i-heroicons-eye" color="primary" size="sm" />
        </nav>
        <!-- SSR 與剛開頁時 store 只有公開版清單（沒有進價、也缺沒公開的模型），等站長完整版載入後才渲染；仍找不到才顯示找不到 -->
        <OwnerDataGate>
            <div v-if="currentModel" class="space-y-10">
                <ModelDetialBaseInfo :current-model="currentModel" />
                <ModelDetialPurchaseInfo :current-model="currentModel" />
                <ModelDetialFinishInfo :model-id="modelId" :current-model="currentModel" />
            </div>
            <div v-else class="py-20 text-center text-steel-300">
                <p>找不到這個模型，可能已經刪除。</p>
            </div>
        </OwnerDataGate>
    </main>
</template>
<script setup lang="ts">
const { currentModel, modelId } = useMyModel()
//基本資料的展示頁瀏覽次數：每次進到這頁重新抓
const { load: loadModelViewCounts } = useItemViewCounts('model')
onMounted(() => loadModelViewCounts())
</script>
