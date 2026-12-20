<template>
    <!-- SSR 與剛開頁時 store 只有公開版清單（沒有進價、也缺沒公開的模型），等站長完整版載入後才渲染；仍找不到才顯示找不到 -->
    <OwnerDataGate>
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
    <div v-else class="py-20 text-center text-steel-300">
        <p class="mb-4">找不到這個模型，可能已經刪除。</p>
        <UButton to="/User/MyModel" label="回我的模型" color="primary" />
    </div>
    </OwnerDataGate>
</template>
<script setup lang="ts">
const { currentModel, modelId } = useMyModel()
</script>
