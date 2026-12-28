<template>
    <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <MyFormGroup :label="`名稱（最多 ${EXTRA_COST_NAME_MAX_LENGTH} 字）`" class="col-span-2">
            <MyInput v-model="cost.name" :maxlength="EXTRA_COST_NAME_MAX_LENGTH" placeholder="例如：蝕刻片" :list="listId" :autofocus="autofocus" autocomplete="off" />
            <datalist :id="listId">
                <option v-for="name in names" :key="name" :value="name" />
            </datalist>
        </MyFormGroup>
        <MyFormGroup label="金額（每件）">
            <MyInput v-model="cost.price" type="number" placeholder="金額" />
            <ModelFormTwdHint :price="cost.price" :currency="cost.currency" :exchange-rate="cost.exchangeRate" />
        </MyFormGroup>
        <MyFormGroup label="幣種">
            <MySelect v-model="cost.currency" :options="CURRENCY_OPTIONS" option-attribute="label" value-attribute="value" />
        </MyFormGroup>
        <MyFormGroup v-if="cost.currency === Currency.RMB" label="匯率">
            <MyInput v-model="cost.exchangeRate" type="number" placeholder="留空用預設" />
        </MyFormGroup>
        <MyFormGroup label="購買日期" :class="cost.currency === Currency.RMB ? 'col-span-1 sm:col-span-3' : 'col-span-2 sm:col-span-4'">
            <DateField v-model="cost.date" :label="dateLabel" />
        </MyFormGroup>
    </div>
</template>

<script setup lang="ts">
import { Currency } from '~/types/model'
import type { PurchaseExtraCost } from '~/types/purchaseInfo'
import { CURRENCY_OPTIONS } from '~/utils/currency'
import { EXTRA_COST_NAME_MAX_LENGTH } from '~/utils/modelInput'

// 單筆追加金額的欄位（追加金額清單與快速新增彈窗共用）：直接改傳入的 cost，呼叫端要傳表單自己的複本；名稱有填過的名稱可選
defineProps<{
    cost: PurchaseExtraCost
    dateLabel: string
    autofocus?: boolean //新增的那一筆自動聚焦名稱欄
}>()

const listId = useId()
const { names } = useExtraCostNameSuggestions()
</script>
