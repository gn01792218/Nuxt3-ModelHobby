<template>
    <div class="flex flex-wrap gap-1">
        <template v-for="tag in tags" :key="tag">
            <span class="rounded-sm bg-olive-950/70 px-1.5 py-0.5 text-[11px] font-mono uppercase tracking-widest text-olive-300 ring-1 ring-olive-600/60">{{ tag }}</span>
        </template>
    </div>
</template>

<script setup lang="ts">
import { type Model } from "~/types/model"

// 模型卡片上的比例/品牌/類型/題材標籤
const props = defineProps<{
    model: Pick<Model, 'scale' | 'brand' | 'type' | 'theme'>
}>()

const tags = computed(() => [props.model.scale, props.model.brand, props.model.type, props.model.theme].filter(Boolean) as string[])
</script>
