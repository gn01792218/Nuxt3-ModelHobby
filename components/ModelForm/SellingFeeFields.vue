<template>
    <div class="space-y-2">
        <p class="text-sm font-bold text-steel-700 dark:text-steel-200">
            手續費<span class="ml-1 text-xs font-normal text-steel-600 dark:text-steel-300">例如平台成交手續費、金流服務費，填整筆合計（{{ currencyLabel }}），毛利會扣掉</span>
        </p>
        <ul v-if="fees.length" class="space-y-2">
            <li v-for="(fee, index) in fees" :key="getKey(fee)" class="flex items-start gap-2">
                <MyInput
                    v-model="fee.name" :maxlength="SELLING_FEE_NAME_MAX_LENGTH" placeholder="名稱，例如成交手續費" :list="listId" autocomplete="off"
                    :autofocus="fresh.has(fee)" :aria-label="`第 ${index + 1} 筆手續費的名稱`" class="min-w-0 flex-1"
                />
                <MyInput v-model="fee.price" type="number" placeholder="金額" :aria-label="`第 ${index + 1} 筆手續費的金額`" class="w-28 shrink-0" />
                <UButton icon="i-heroicons-trash" color="red" variant="ghost" size="sm" :aria-label="`刪除第 ${index + 1} 筆手續費`" @click="fees.splice(index, 1)" />
            </li>
        </ul>
        <datalist :id="listId">
            <option v-for="name in names" :key="name" :value="name" />
        </datalist>
        <div class="flex flex-wrap items-center gap-3">
            <UButton icon="i-heroicons-plus" color="white" size="sm" label="新增手續費" :disabled="fees.length >= MAX_SELLING_FEES" @click="add" />
            <span v-if="fees.length >= MAX_SELLING_FEES" class="text-xs text-steel-600 dark:text-steel-300">最多 {{ MAX_SELLING_FEES }} 筆</span>
        </div>
        <SellingStatement
            v-if="Number(source.sellingPrice) > 0"
            :source="source" :quantity="quantity" :profit="profit" :profit-label="profitLabel" tone="modal"
            class="rounded-md bg-steel-100 p-3 text-steel-800 dark:bg-steel-800/60 dark:text-steel-100"
        />
    </div>
</template>

<script setup lang="ts">
import type { PurchaseInfo, PurchaseSellingFee } from '~/types/purchaseInfo'
import { CURRENCY_OPTIONS } from '~/utils/currency'
import { MAX_SELLING_FEES, SELLING_FEE_NAME_MAX_LENGTH } from '~/utils/modelInput'
import { createEmptySellingFee } from '~/utils/purchaseInfoForm'

// 賣出手續費清單（購買紀錄表單與賣出商品彈窗共用）：直接改傳入 source 的 sellingFees，呼叫端要傳表單自己的複本
// 金額跟賣出價同幣種、填整筆合計；有填賣出價時在下方顯示賣出金額對帳單（SellingStatement，與購買紀錄卡片相同）；新增的那一筆自動聚焦名稱欄
const props = defineProps<{
    source: Pick<PurchaseInfo, 'sellingPrice' | 'sellingCurrency' | 'sellingExchangeRate'> & { sellingFees: PurchaseSellingFee[] }
    quantity: number //賣出件數，算賣出總額用
    profit?: number | null //整筆毛利，算不出時不顯示
    profitLabel?: string
}>()

const listId = useId()
const { names } = useSellingFeeNameSuggestions()
const fees = computed(() => props.source.sellingFees)
const currencyLabel = computed(() => CURRENCY_OPTIONS.find(option => option.value === props.source.sellingCurrency)?.label ?? '')

// 列的 key 與「剛新增」狀態跟著物件走（沒有 id 的新列也能區分），刪掉前面的列不會錯位
const fresh = new WeakSet<PurchaseSellingFee>()
const keys = new WeakMap<PurchaseSellingFee, number>()
let nextKey = 0
function getKey(fee: PurchaseSellingFee) {
    if (!keys.has(fee)) keys.set(fee, nextKey++)
    return keys.get(fee)!
}

function add() {
    fees.value.push(createEmptySellingFee())
    fresh.add(fees.value[fees.value.length - 1]) //取回清單裡的響應式物件，狀態才對得上 v-for 的項目
}
</script>
