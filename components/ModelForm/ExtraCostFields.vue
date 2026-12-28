<template>
    <FormSection title="追加金額" hint="例如後來加買的蝕刻片、木甲板，以每件計，會加進成本" :columns="1">
        <p v-if="!costs.length" class="text-sm text-steel-600 dark:text-steel-300">沒有追加金額</p>
        <ul v-else class="divide-y divide-steel-200 rounded-md ring-1 ring-steel-200 dark:divide-steel-700 dark:ring-steel-700">
            <li v-for="(cost, index) in costs" :key="getKey(cost)" class="p-3">
                <!-- 已填好的列收成一行摘要，點編輯才展開，清單再長也一眼看完 -->
                <div class="flex items-center gap-2">
                    <div v-if="!isExpanded(cost)" class="min-w-0 flex-1 text-sm text-steel-800 dark:text-steel-100">
                        <TruncateText :text="cost.name" class="font-bold" touch-lines />
                        <span class="text-steel-600 dark:text-steel-300">
                            {{ formatCurrencyPrice(Number(cost.price) || 0, cost.currency) }}<template v-if="cost.date">・{{ formatDateYYYYMMDD(cost.date) }}</template>
                        </span>
                    </div>
                    <span v-else class="flex-1 text-xs font-bold text-steel-600 dark:text-steel-300">第 {{ index + 1 }} 筆</span>
                    <UButton
                        v-if="!isExpanded(cost)"
                        icon="i-heroicons-pencil-square"
                        color="gray"
                        variant="ghost"
                        size="xs"
                        :aria-label="`編輯追加金額「${cost.name}」`"
                        @click="expanded.add(cost)"
                    />
                    <UButton v-else-if="isComplete(cost)" icon="i-heroicons-chevron-up" color="gray" variant="ghost" size="xs" label="收起" @click="expanded.delete(cost)" />
                    <UButton icon="i-heroicons-trash" color="red" variant="ghost" size="xs" :aria-label="`刪除第 ${index + 1} 筆追加金額`" @click="costs.splice(index, 1)" />
                </div>
                <ModelFormExtraCostRowFields
                    v-if="isExpanded(cost)"
                    class="mt-2"
                    :cost="cost"
                    :date-label="`第 ${index + 1} 筆追加金額的購買日期`"
                    :autofocus="fresh.has(cost)"
                />
            </li>
        </ul>
        <div class="flex flex-wrap items-center gap-3">
            <UButton icon="i-heroicons-plus" color="white" size="sm" label="新增一筆" :disabled="costs.length >= MAX_EXTRA_COSTS" @click="add" />
            <span v-if="costs.length >= MAX_EXTRA_COSTS" class="text-xs text-steel-600 dark:text-steel-300">最多 {{ MAX_EXTRA_COSTS }} 筆</span>
        </div>
        <p class="text-sm text-steel-700 dark:text-steel-200">
            單件成本 <UnitCostBreakdown :source="form" />
            <span class="block text-xs text-steel-600 dark:text-steel-300">購買單價＋追加金額，換算台幣</span>
        </p>
    </FormSection>
</template>

<script setup lang="ts">
import type { PurchaseExtraCost, PurchaseInfoForm } from '~/types/purchaseInfo'
import { formatCurrencyPrice } from '~/utils/currency'
import { MAX_EXTRA_COSTS } from '~/utils/modelInput'
import { createEmptyExtraCost } from '~/utils/purchaseInfoForm'

// 購買紀錄的追加金額清單（購買紀錄表單共用）：直接改傳入 form 的 extraCosts，呼叫端要傳表單自己的複本
// 已填好名稱與金額的列預設收成摘要；新增、沒填完的列展開編輯；新增的那一筆自動聚焦名稱欄
const props = defineProps<{ form: PurchaseInfoForm }>()

const { formatDateYYYYMMDD } = useDate()
const costs = computed(() => props.form.extraCosts)

// 列的狀態跟著物件走（沒有 id 的新列也能區分），刪掉前面的列不會錯位
const expanded = reactive(new WeakSet<PurchaseExtraCost>())
const fresh = new WeakSet<PurchaseExtraCost>()
const keys = new WeakMap<PurchaseExtraCost, number>()
let nextKey = 0
function getKey(cost: PurchaseExtraCost) {
    if (!keys.has(cost)) keys.set(cost, nextKey++)
    return keys.get(cost)!
}
const isComplete = (cost: PurchaseExtraCost) => !!cost.name?.trim() && cost.price !== null && cost.price !== undefined && String(cost.price).trim() !== ''
const isExpanded = (cost: PurchaseExtraCost) => expanded.has(cost) || !isComplete(cost)

function add() {
    costs.value.push(createEmptyExtraCost())
    const cost = costs.value[costs.value.length - 1] //取回清單裡的響應式物件，狀態才對得上 v-for 的項目
    fresh.add(cost)
    expanded.add(cost)
}
</script>
