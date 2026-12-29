<template>
    <div class="overflow-x-auto">
        <template v-if="currentTable">
            <table v-if="cvsMethods.length" class="w-full min-w-[280px] text-sm">
                <thead>
                    <tr class="border-b border-steel-500/40 text-left">
                        <th class="py-1 pr-2 font-bold">商品總額</th>
                        <th v-for="method in cvsMethods" :key="method" class="py-1 pr-2 font-bold last:pr-0">{{ getShippingMethodLabel(method) }}</th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="row in rows" :key="row.label" class="border-b border-steel-500/20">
                        <td class="py-1 pr-2">{{ row.label }}</td>
                        <td v-for="method in cvsMethods" :key="method" class="py-1 pr-2 font-mono last:pr-0">{{ row.fees[method] }} 元</td>
                    </tr>
                </tbody>
            </table>
            <p v-if="methods.includes(ShippingMethod.賣貨便)" class="mt-2 text-sm">7-11 賣貨便：每筆 <span class="font-mono">{{ currentTable[ShippingMethod.賣貨便] }} 元</span>（在賣貨便線上付款，不接受取貨付款）</p>
        </template>
        <p v-else class="text-sm">{{ pending ? '運費表載入中…' : '運費表暫時無法載入，請稍後重新整理。' }}</p>
        <p v-if="footnote" class="mt-1 text-xs">{{ footnote }}</p>
    </div>
</template>

<script setup lang="ts">
import { ALL_SHIPPING_METHODS, SHOP_RULES, ShippingMethod, type ShippingFeeTable } from "~/data/shop"

// 運費表：商品頁、條款頁與結帳頁的條款彈窗共用；文字顏色沿用外層，深色頁面與淺色彈窗都看得清楚
// 預設顯示站長在後台設定的費率（公開 API），只列啟用中的取貨方式；傳 table 時改顯示指定的級距表（例如後台的預覽）
// showAll：不管啟用與否列出全部取貨方式（條款頁是規則全文、後台要看得到關閉中方式的費率）
const props = defineProps<{ table?: ShippingFeeTable | null, showAll?: boolean }>()

const { feeTable, pending, enabledMethods } = useEnabledShippingMethods()
const currentTable = computed(() => props.table ?? feeTable.value ?? null)
const methods = computed(() => {
    if (props.showAll) return ALL_SHIPPING_METHODS
    return props.table ? getEnabledShippingMethods(props.table) : enabledMethods.value
})
const cvsMethods = computed(() => pickCvsShippingMethods(methods.value))
const rows = computed(() => currentTable.value ? getShippingFeeRows(currentTable.value, cvsMethods.value) : [])
const footnote = computed(() => {
    const parts = [
        methods.value.includes(ShippingMethod.面交) ? `面交（限${SHOP_RULES.meetupCity}）免運費` : '',
        cvsMethods.value.length ? '超商運費整筆訂單收一次' : '',
    ].filter(Boolean)
    return parts.length ? `${parts.join('；')}。` : ''
})
</script>
