<template>
    <div class="flex items-center gap-2">
        <MySelect v-model="modelValue" class="min-w-0 flex-1" :options="options" :placeholder="`選擇${label}`" />
        <UButton icon="i-heroicons-plus" color="gray" variant="outline" :aria-label="`新增${label}`" :title="`新增${label}`" @click="adding = true" />
        <ModelOptionEditModal v-model="adding" :kind="kind" select-existing @saved="name => modelValue = name" />
    </div>
</template>

<script setup lang="ts">
import { MODEL_OPTION_LABELS, withCurrentOption, type ModelOptionKind } from '~/utils/modelOption'

// 模型表單的品牌／比例／題材下拉選單，旁邊可快速新增選項（新增後直接選取）；清單來自後台設定（useModelOptions）
const props = defineProps<{ kind: ModelOptionKind }>()
const modelValue = defineModel<string | null | undefined>()

const { optionsOf } = useModelOptions()
const adding = ref(false)
const label = computed(() => MODEL_OPTION_LABELS[props.kind])
//目前的值不在清單裡（舊資料）時也列出來，避免編輯時被清空
const options = computed(() => withCurrentOption(optionsOf(props.kind), modelValue.value))
</script>
