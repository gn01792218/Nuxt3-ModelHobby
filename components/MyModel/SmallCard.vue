<template>
    <UCard class="cursor-pointer bg-main-400"  @click="gottoItem(model.id)">
        <p>{{ model.name_zh }}</p>
        <MyModelProfitText v-if="searchShowProfit" :model="model" class="inline-block rounded bg-main-50 px-1.5" />
        <div class="d-flex mb-5">
            <UBadge class="mr-2" color="gray">{{ model.scale }}</UBadge>
            <UBadge class="mr-2" color="gray">{{ model.brand }}</UBadge>
            <UBadge class="mr-2" color="gray">{{ model.type }}</UBadge>
            <UBadge color="gray">{{ model.theme }}</UBadge>
        </div>
        <NuxtImg v-if="model.finish_infos?.[0]?.gallery?.[0]" loading="lazy" format="webp" :modifiers="{rotate: null}" class="w-full md:h-full" width="300" :src="getModelFinishImagePublicUrl(model.finish_infos[0].gallery[0])"/>
        <NuxtImg v-else-if="model.main_img" loading="lazy" format="webp"  :modifiers="{rotate: null}"  class="w-full md:h-full" width="300" :src="getModelMainImagePublicUrl(model.main_img)"/>
        <NuxtImg v-else loading="lazy" :modifiers="{rotate: null}" src="/imagePlaceHolder.jpg" format="webp" alt="沒有上傳圖片"/>
        <MyModelStatusAmounts :items="getStatusAmounts(model)" />
    </UCard>
</template>

<script setup lang="ts">
import { useMyModelStore } from "~/store/useMyModelStore"
import { type Model } from "~/types/model"
import { getStatusAmounts } from "~/utils/modelStatus"

defineProps<{
    model:Model,
}>()

const { getModelMainImagePublicUrl, getModelFinishImagePublicUrl } = useMyModelImg()
const { setOpenSearchPanel } = useMyModelStore()
const { searchShowProfit } = storeToRefs(useMyModelStore())
const { navergateToMyModelDetial } = useMyModel()

function gottoItem(modelId: number) {
    setOpenSearchPanel(false)
    navergateToMyModelDetial(modelId)
}
</script>