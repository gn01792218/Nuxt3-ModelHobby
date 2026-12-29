<template>
    <PanelCard class="space-y-3">
        <h2 class="font-bold text-steel-50">優惠券</h2>
        <!-- 放在結帳表單裡，不能再包一層 form：Enter 改由輸入框自己處理，避免送出整張訂單 -->
        <div class="flex gap-2">
            <MyInput v-model="codeInput" class="min-w-0 flex-1" placeholder="輸入優惠碼" autocomplete="off" :maxlength="20" aria-label="優惠碼" @keydown.enter.prevent="applyCode" />
            <UButton color="gray" label="套用" :loading="loading && !!appliedCode" :disabled="!codeInput.trim()" @click="applyCode" />
        </div>
        <p v-if="quote?.codeError" class="text-xs text-acent-300" role="alert">{{ quote.codeError }}</p>

        <p v-if="loading && !quote" class="text-sm text-steel-300">查詢可用的優惠中…</p>
        <p v-else-if="failed" class="text-sm text-steel-300">
            優惠查詢失敗，<button type="button" class="underline" @click="refresh">重新查詢</button>
        </p>
        <fieldset v-else-if="quote?.options.length" class="space-y-2">
            <legend class="sr-only">選擇要使用的優惠券（每筆訂單限用一張）</legend>
            <!-- 票券本身就是選項：已選的加光暈與「已選用」，未選的較暗；原生 radio 保留給鍵盤操作與報讀，聚焦時卡片顯示外框 -->
            <label v-for="option in quote.options" :key="option.id" class="block cursor-pointer">
                <input v-model="selectedId" type="radio" name="checkout-coupon" :value="option.id" class="peer sr-only"
                    :aria-label="`${option.title}，折抵 NT$ ${option.discount.toLocaleString('en-US')}`">
                <CouponSummaryCard :summary="option" :glow="selectedId === option.id"
                    class="rounded-2xl transition-opacity peer-focus-visible:ring-2 peer-focus-visible:ring-ochre-300 motion-reduce:transition-none"
                    :class="selectedId === option.id ? '' : 'opacity-75 hover:opacity-100'">
                    <template #stub>
                        <span class="text-sm font-bold">−NT$ {{ option.discount.toLocaleString('en-US') }}</span>
                        <span v-if="selectedId === option.id" class="flex items-center gap-0.5 rounded-full bg-earth-950 px-2 py-0.5 text-xs font-bold text-ochre-200">
                            <UIcon name="i-heroicons-check" class="h-3.5 w-3.5" aria-hidden="true" />已選用
                        </span>
                    </template>
                </CouponSummaryCard>
            </label>
            <label class="flex cursor-pointer items-center gap-2 rounded-md border p-2 text-sm text-steel-200"
                :class="selectedId === NONE ? 'border-ochre-300 bg-earth-950/60' : 'border-steel-500/30 hover:border-steel-400/60'">
                <input v-model="selectedId" type="radio" name="checkout-coupon" :value="NONE" class="accent-ochre-400">
                不使用優惠券
            </label>
        </fieldset>
        <p v-else-if="quote && !spendHints.length" class="text-sm text-steel-300">目前沒有可用的優惠券。</p>

        <!-- 只差最低消費的券直接列出差多少，吸引買家回去湊單；其他原因不能用的收在下方 -->
        <CouponSpendHint :items="spendHints" />

        <details v-if="otherUnavailable.length" class="text-xs text-steel-300">
            <summary class="cursor-pointer">{{ otherUnavailable.length }} 張優惠券{{ spendHints.length ? "因其他原因" : "" }}目前不能使用</summary>
            <ul class="mt-1 space-y-0.5 pl-4">
                <li v-for="(item, index) in otherUnavailable" :key="index">{{ item.title }}：{{ item.reason }}</li>
            </ul>
        </details>

        <UAlert v-if="modelValue" color="ochre" variant="subtle" icon="i-heroicons-exclamation-triangle" title="優惠券一經下單即使用、不退還" :description="COUPON_NO_REFUND_NOTICE" />
    </PanelCard>
</template>

<script setup lang="ts">
import useCouponAPI from "~/composables/api/useCouponAPI"
import type { ShippingMethod } from "~/data/shop"
import type { CouponOption, CouponQuoteResponse } from "~/types/coupon"
import type { CartItem } from "~/types/order"
import { COUPON_NO_REFUND_NOTICE, sortBySpendShortfall } from "~/utils/coupon"

// 結帳頁的優惠券選擇：依購物車與取貨方式向 server 試算，預設選折抵最多的一張，買家可改選或不使用
// 金額只是試算，送出時 server 會重新檢查與計算
const props = defineProps<{
    items: CartItem[]
    shippingMethod: ShippingMethod
}>()
const modelValue = defineModel<CouponOption | null>({ required: true })
//試算中（例如剛換取貨方式）：已選的券折抵金額可能已經不對，結帳頁要等試算回來才能送出
const pending = defineModel<boolean>('pending', { default: false })

const NONE = 0
const { quoteCoupons } = useCouponAPI()
const quote = ref<CouponQuoteResponse | null>(null)
const loading = ref(false)
const failed = ref(false)
const codeInput = ref('')
const appliedCode = ref<string | null>(null)
const selectedId = ref<number | null>(null) //null：還沒選過，試算回來自動選折抵最多的
let requestSeq = 0
//只差最低消費的券（差最少的在前）與其他不能用的券
const spendHints = computed(() => sortBySpendShortfall(quote.value?.unavailable ?? []))
const otherUnavailable = computed(() => (quote.value?.unavailable ?? []).filter(item => !item.progress))

async function refresh() {
    if (!props.items.length) return
    const seq = ++requestSeq
    loading.value = true
    const result = await quoteCoupons(props.items, props.shippingMethod, appliedCode.value)
    if (seq !== requestSeq) return //只採用最後一次試算
    loading.value = false
    failed.value = !result
    if (!result) {
        //失敗（例如太頻繁）時不再帶著代碼重算，重新查詢至少能列出自動套用與專屬券
        appliedCode.value = null
        quote.value = null
        selectedId.value = null
        return
    }
    //剛輸入的代碼不能用就不再帶著它重算
    if (result.codeError) appliedCode.value = null
    quote.value = result
    pickDefault(result)
}

// 已選的券還能用就保留、選「不使用」就維持；否則（第一次、剛套用優惠碼、原本的券不能用了）選折抵最多的
let justAppliedCode = false
function pickDefault(result: CouponQuoteResponse) {
    const entered = justAppliedCode ? result.options.find(option => option.code) : undefined
    justAppliedCode = false
    if (entered) selectedId.value = entered.id
    else if (selectedId.value === NONE) return
    else if (!result.options.some(option => option.id === selectedId.value)) selectedId.value = result.options[0]?.id ?? null
}

function applyCode() {
    const code = codeInput.value.trim()
    if (!code) return
    appliedCode.value = code
    justAppliedCode = true
    refresh()
}

watch(() => [props.items, props.shippingMethod] as const, refresh, { immediate: true, deep: true })
watch(loading, (value) => { pending.value = value }, { immediate: true })
watchEffect(() => {
    modelValue.value = quote.value?.options.find(option => option.id === selectedId.value) ?? null
})
</script>
