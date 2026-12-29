<template>
    <!-- 對帳單式：一行一項、金額靠右，實收放最後並用大字突顯 -->
    <div class="text-sm">
        <p v-if="!amounts.gross" class="flex justify-between gap-4">
            <span class="opacity-80">賣出單價</span>
            <span>未填</span>
        </p>
        <template v-else>
            <dl class="space-y-1">
                <div class="flex justify-between gap-4">
                    <dt class="opacity-80">賣出單價</dt>
                    <dd class="text-right">{{ formatCurrencyPrice(Number(source.sellingPrice), source.sellingCurrency) }}<template v-if="quantity > 1"> × {{ quantity }} 件</template></dd>
                </div>
                <div v-for="(fee, index) in fees" :key="fee.id ?? index" class="flex justify-between gap-4">
                    <dt class="min-w-0 break-words opacity-80">{{ fee.name.trim() || '手續費' }}</dt>
                    <dd class="shrink-0 text-right">− {{ formatCurrencyPrice(Number(fee.price) || 0, source.sellingCurrency) }}</dd>
                </div>
            </dl>
            <dl class="mt-2 space-y-1 border-t border-steel-500/30 pt-2">
                <div class="flex items-start justify-between gap-4">
                    <dt>
                        <span class="font-bold">實收</span>
                        <span v-if="feeShare" class="ml-1 text-xs opacity-80">（手續費 {{ feeShare }}）</span>
                    </dt>
                    <dd class="text-right">
                        <span class="block text-lg font-bold leading-tight">{{ formatCurrencyPrice(amounts.net, source.sellingCurrency) }}</span>
                        <span v-if="source.sellingCurrency !== Currency.TW" class="block text-xs opacity-80">約 {{ formatRoundedTWD(netTWD) }}</span>
                    </dd>
                </div>
                <div v-if="profit !== null && profit !== undefined" class="flex justify-between gap-4">
                    <dt class="opacity-80">{{ profitLabel }}<template v-if="quantity > 1">（{{ quantity }} 件合計）</template></dt>
                    <dd class="text-right" :class="profitClass(profit, tone)">{{ profitText(profit) }}</dd>
                </div>
            </dl>
        </template>
    </div>
</template>

<script setup lang="ts">
import { Currency } from '~/types/model'
import type { PurchaseInfo, PurchaseSellingFee } from '~/types/purchaseInfo'
import { formatCurrencyPrice, formatRoundedTWD, formatShareOfTotal } from '~/utils/currency'
import { getSellingAmounts } from '~/utils/sellingAmount'

// 賣出金額對帳單（購買紀錄卡片、購買紀錄表單、賣出商品彈窗共用）：賣出單價（× 件數）、每一筆手續費、整筆實收（原幣，外幣加換算台幣）與毛利
// 手續費佔比以賣出總額為分母；文字顏色沿用外層（卡片固定深色底、彈窗跟著淺色/深色模式），次要文字只調淡
// quantity：賣出件數；profit：整筆毛利，不傳或 null 時不顯示毛利列；profitLabel：毛利列名稱（例如賣出前用「預估毛利」）
const props = withDefaults(defineProps<{
    source: Pick<PurchaseInfo, 'sellingPrice' | 'sellingCurrency' | 'sellingExchangeRate'> & { sellingFees?: PurchaseSellingFee[] }
    quantity: number
    profit?: number | null
    profitLabel?: string
    tone?: 'page' | 'modal' //毛利顏色依底色選色階：頁面固定深色底用 page，彈窗用 modal
}>(), { profit: null, profitLabel: '毛利', tone: 'page' })

const { toTWD } = useExchange()
const { profitText, profitClass } = useProfit()
const fees = computed(() => props.source.sellingFees ?? [])
const amounts = computed(() => getSellingAmounts(props.source, props.quantity))
const feeShare = computed(() => amounts.value.fee > 0 ? formatShareOfTotal(amounts.value.fee, amounts.value.gross) : null)
const netTWD = computed(() => toTWD(props.source.sellingCurrency, amounts.value.net, 1, props.source.sellingExchangeRate) ?? 0)
</script>
