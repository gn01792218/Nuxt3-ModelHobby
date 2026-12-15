<template>
    <!-- SSR 與剛開頁時 store 只有公開版清單：不在公開清單的模型（沒有完成照、沒上架、沒人收藏）要等瀏覽器端載入站長完整版才找得到，
         找到前不渲染各區塊（各區塊都假設 currentModel 存在），完整版載入後仍找不到才顯示找不到 -->
    <div v-if="currentModel">
        <!-- <UButton label="webp" color="red" variant="ghost" icon="i-heroicons-x-mark-20-solid" class="-my-1" @click="allImageToWebp()" /> -->
        <ModelDetialBaseInfo :current-model="currentModel" />
        <Divider title="Size Info" icon-name="i-heroicons-rectangle-stack-solid"/>
        <ModelDetialModelSize :current-model="currentModel"/>
        <Divider title="Purchase Info" icon-name="i-heroicons-currency-dollar-20-solid"/>
        <ModelDetialPurchaseInfo :current-model="currentModel"/>
        <Divider title="Finish Info" icon-name="i-heroicons-flag-20-solid"/>
        <ModelDetialFinishInfo :model-id="modelId" :current-model="currentModel"/>
    </div>
    <div v-else-if="ownerModelsLoaded" class="py-20 text-center text-steel-300">
        <p class="mb-4">找不到這個模型，可能已經刪除。</p>
        <UButton to="/User/MyModel" label="回我的模型" color="primary" />
    </div>
    <p v-else class="py-20 text-center text-steel-300" role="status">載入中…</p>
</template>
<script setup lang="ts">
const { currentModel, modelId } = useMyModel()
const { ownerModelsLoaded } = useFetchMyModels()
</script>
