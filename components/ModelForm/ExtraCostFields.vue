<template>
    <FormSection title="追加金額" hint="例如後來加買的蝕刻片、木甲板，以每件計，會加進成本" :columns="1">
        <p v-if="!costs.length" class="text-sm text-steel-600 dark:text-steel-300">沒有追加金額</p>
        <ul v-else class="space-y-3">
            <li v-for="(cost, index) in costs" :key="index" class="rounded-md p-3 ring-1 ring-steel-200 dark:ring-steel-700">
                <div class="mb-2 flex items-center justify-between">
                    <span class="text-xs font-bold text-steel-600 dark:text-steel-300">第 {{ index + 1 }} 筆</span>
                    <UButton icon="i-heroicons-trash" color="red" variant="ghost" size="xs" :aria-label="`刪除第 ${index + 1} 筆追加金額`" @click="costs.splice(index, 1)" />
                </div>
                <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <MyFormGroup :label="`名稱（最多 ${EXTRA_COST_NAME_MAX_LENGTH} 字）`" class="sm:col-span-full">
                        <MyInput v-model="cost.name" :maxlength="EXTRA_COST_NAME_MAX_LENGTH" placeholder="例如：蝕刻片" />
                    </MyFormGroup>
                    <MyFormGroup label="金額（每件）">
                        <MyInput v-model="cost.price" type="number" placeholder="金額" />
                    </MyFormGroup>
                    <MyFormGroup label="幣種">
                        <MySelect v-model="cost.currency" :options="CURRENCY_OPTIONS" option-attribute="label" value-attribute="value" />
                    </MyFormGroup>
                    <MyFormGroup v-if="cost.currency === Currency.RMB" label="匯率">
                        <MyInput v-model="cost.exchangeRate" type="number" placeholder="留空使用預設匯率" />
                    </MyFormGroup>
                    <MyFormGroup label="購買日期">
                        <DateField v-model="cost.date" :label="`第 ${index + 1} 筆追加金額的購買日期`" />
                    </MyFormGroup>
                </div>
            </li>
        </ul>
        <div class="flex flex-wrap items-center gap-3">
            <UButton icon="i-heroicons-plus" color="white" size="sm" label="新增一筆" :disabled="costs.length >= MAX_EXTRA_COSTS" @click="costs.push(createEmptyExtraCost())" />
            <span v-if="costs.length >= MAX_EXTRA_COSTS" class="text-xs text-steel-600 dark:text-steel-300">最多 {{ MAX_EXTRA_COSTS }} 筆</span>
        </div>
        <p class="text-sm text-steel-700 dark:text-steel-200">
            單件成本約 <span class="font-bold">NT$ {{ Math.round(unitCostTWD).toLocaleString('en-US') }}</span>
            <span class="text-xs text-steel-600 dark:text-steel-300">（購買單價＋追加金額）</span>
        </p>
    </FormSection>
</template>

<script setup lang="ts">
import { Currency } from '~/types/model'
import type { PurchaseInfoForm } from '~/types/purchaseInfo'
import { CURRENCY_OPTIONS } from '~/utils/currency'
import { EXTRA_COST_NAME_MAX_LENGTH, MAX_EXTRA_COSTS } from '~/utils/modelInput'
import { createEmptyExtraCost } from '~/utils/purchaseInfoForm'

// 購買紀錄的追加金額清單（購買紀錄表單共用）：直接改傳入 form 的 extraCosts，呼叫端要傳表單自己的複本
const props = defineProps<{ form: PurchaseInfoForm }>()

const { getUnitCostTWD } = useProfit()
const costs = computed(() => props.form.extraCosts)
const unitCostTWD = computed(() => getUnitCostTWD(props.form))
</script>
