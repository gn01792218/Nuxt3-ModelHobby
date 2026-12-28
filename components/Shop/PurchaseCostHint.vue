<template>
    <span v-if="total !== null">
        購買成本約 {{ formatRoundedTWD(total) }} / 件<template v-if="items.length > 1">（{{ items.map(item => `${item.name} ${formatRoundedAmount(item.amount)}`).join(' ＋ ') }}）</template>
    </span>
</template>

<script setup lang="ts">
import { formatRoundedAmount, formatRoundedTWD } from '~/utils/currency'

// 上架相關畫面的購買成本提示：單件成本（換算台幣），有追加金額時括號列出每一項，例如「購買成本約 NT$ 1,400 / 件（購買單價 1,000 ＋ 蝕刻片 250 ＋ 木甲板 150）」
// 商品 API 不帶進價，從 store 的站長完整版依購買紀錄 id 取（usePurchaseUnitPrice）；沒有任何成本時不顯示，呼叫端自行處理沒有成本的提示
const props = defineProps<{ purchaseInfoId: number }>()

const { getPurchaseUnitPriceTWD, getPurchaseCostItems } = usePurchaseUnitPrice()
const total = computed(() => getPurchaseUnitPriceTWD(props.purchaseInfoId))
const items = computed(() => getPurchaseCostItems(props.purchaseInfoId))
</script>
