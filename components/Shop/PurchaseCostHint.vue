<template>
    <span v-if="total !== null">
        購買成本約 {{ formatRoundedTWD(total) }} / 件<template v-if="hasExtraCosts">
            <template v-if="!collapsible || expanded">（{{ detailText }}）</template>
            <button
                v-if="collapsible"
                type="button"
                class="ml-1 font-bold text-acent-700 underline underline-offset-2 hover:text-acent-600 dark:text-acent-300 dark:hover:text-acent-200"
                :aria-expanded="expanded"
                @click="expanded = !expanded"
            >{{ expanded ? '收起' : `明細（含 ${items.length - 1} 筆追加金額）` }}</button>
        </template>
    </span>
</template>

<script setup lang="ts">
import { formatRoundedAmount, formatRoundedTWD } from '~/utils/currency'

// 上架相關畫面的購買成本提示：單件成本（換算台幣），有追加金額時列出每一項，例如「購買成本約 NT$ 1,400 / 件（購買單價 1,000 ＋ 蝕刻片 250 ＋ 木甲板 150）」
// collapsible：一次列很多筆的批次畫面用，先只顯示總額，點「明細」才展開，每列不會被拉成好幾行
// 商品 API 不帶進價，從 store 的站長完整版依購買紀錄 id 取（usePurchaseUnitPrice）；沒有任何成本時不顯示，呼叫端自行處理沒有成本的提示
const props = defineProps<{
    purchaseInfoId: number
    collapsible?: boolean
}>()

const { getPurchaseUnitPriceTWD, getPurchaseCostItems } = usePurchaseUnitPrice()
const total = computed(() => getPurchaseUnitPriceTWD(props.purchaseInfoId))
const items = computed(() => getPurchaseCostItems(props.purchaseInfoId))
const hasExtraCosts = computed(() => items.value.length > 1)
const detailText = computed(() => items.value.map(item => `${item.name} ${formatRoundedAmount(item.amount)}`).join(' ＋ '))
const expanded = ref(false)
</script>
