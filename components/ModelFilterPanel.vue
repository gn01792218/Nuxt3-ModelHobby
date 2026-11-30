<template>
    <div class="mb-6 space-y-3 rounded-xl bg-olive-950/40 p-4 ring-1 ring-olive-400/20 sm:p-6">
        <!-- 常駐：搜尋框＋actions 插槽（例如排序） -->
        <div class="flex flex-wrap items-center gap-2">
            <MyInput
                v-model="selectedKeyword"
                placeholder="在目前篩選結果中搜尋名稱、品牌關鍵字"
                class="min-w-0 flex-1 basis-56"
            />
            <slot name="actions" />
        </div>

        <!-- 篩選條件預設收起，標籤上顯示目前套用了幾個條件 -->
        <button
            type="button"
            class="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-earth-100 transition-colors hover:text-earth-50 sm:text-sm"
            :aria-expanded="open"
            @click="open = !open"
        >
            <UIcon name="i-heroicons-adjustments-horizontal" class="h-4 w-4" />
            篩選條件
            <span v-if="activeCount" class="rounded-full bg-acent-500 px-1.5 text-[10px] font-bold leading-4 text-white">{{ activeCount }}</span>
            <UIcon name="i-heroicons-chevron-down" class="h-4 w-4 transition-transform duration-200 motion-reduce:transition-none" :class="open ? 'rotate-180' : ''" />
        </button>
        <CollapseSection :open="open">
            <div class="space-y-4 pt-2">
                <div class="flex flex-wrap gap-3">
                    <MySelect
                        v-model="selectedBrand"
                        :options="brandOptions"
                        placeholder="選擇品牌"
                        select-class="rounded-sm bg-olive-900/60 font-mono text-sm text-olive-50 ring-1 ring-olive-400/30 focus:ring-2 focus:ring-acent-400"
                        class="max-w-[10rem]"
                    />
                    <MySelect
                        v-model="selectedType"
                        :options="typeOptions"
                        placeholder="選擇類型"
                        select-class="rounded-sm bg-olive-900/60 font-mono text-sm text-olive-50 ring-1 ring-olive-400/30 focus:ring-2 focus:ring-acent-400"
                        class="max-w-[10rem]"
                    />
                    <MySelect
                        v-model="selectedScale"
                        :options="scaleOptions"
                        placeholder="選擇比例"
                        select-class="rounded-sm bg-olive-900/60 font-mono text-sm text-olive-50 ring-1 ring-olive-400/30 focus:ring-2 focus:ring-acent-400"
                        class="max-w-[10rem]"
                    />
                    <MySelect
                        v-model="selectedTheme"
                        :options="themeOptions"
                        placeholder="選擇題材"
                        select-class="rounded-sm bg-olive-900/60 font-mono text-sm text-olive-50 ring-1 ring-olive-400/30 focus:ring-2 focus:ring-acent-400"
                        class="max-w-[10rem]"
                    />
                </div>
                <button
                    type="button"
                    class="rounded-sm bg-earth-700/50 px-4 py-1.5 font-mono text-xs uppercase tracking-widest text-earth-50 ring-1 ring-earth-200/30 transition-colors hover:bg-earth-600/60 sm:text-sm"
                    @click="emit('reset')"
                >
                    重置篩選條件
                </button>
            </div>
        </CollapseSection>
    </div>
</template>

<script setup lang="ts">
// 模型篩選面板（全站共用）：搜尋框與 actions 插槽常駐，品牌/類型/比例/題材收在「篩選條件」下拉區，預設收起
defineProps<{
    brandOptions: string[]
    typeOptions: string[]
    scaleOptions: string[]
    themeOptions: string[]
}>()

const selectedBrand = defineModel<string>('brand', { default: '' })
const selectedType = defineModel<string>('type', { default: '' })
const selectedScale = defineModel<string>('scale', { default: '' })
const selectedTheme = defineModel<string>('theme', { default: '' })
const selectedKeyword = defineModel<string>('keyword', { default: '' })

const emit = defineEmits<{ reset: [] }>()

const open = ref(false)
//收起時讓使用者知道有幾個條件正在生效（關鍵字在常駐的搜尋框，不算在內）
const activeCount = computed(() => [selectedBrand.value, selectedType.value, selectedScale.value, selectedTheme.value].filter(Boolean).length)
</script>
