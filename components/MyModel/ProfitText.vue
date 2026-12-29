<template>
    <p>
        毛利<span v-if="modelProfit !== null" :class="profitClass(modelProfit, 'light')">{{ profitText(modelProfit) }}</span><span v-else class="text-steel-700"> -</span>
    </p>
</template>

<script setup lang="ts">
import { type Model } from "~/types/model"

// 後台模型卡片的毛利（卡片是淺藍底，用 light 色階）
const props = defineProps<{
    model: Model
}>()

const { getModelSoldProfit, profitText, profitClass } = useProfit()
const modelProfit = computed(() => getModelSoldProfit(props.model))
</script>
