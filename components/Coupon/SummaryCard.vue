<template>
    <component :is="glowing ? GlowBorder : 'div'" v-bind="glowing ? { tone: 'gold' } : {}" class="h-full rounded-2xl">
        <article class="coupon-ticket flex h-full overflow-hidden [--stub:6.5rem] sm:[--stub:7.5rem]" :class="glowing ? 'rounded-[13px]' : 'rounded-2xl'">
            <div class="flex w-[var(--stub)] shrink-0 flex-col items-center justify-center gap-1 px-2 py-3 text-center" :class="muted ? 'bg-steel-700 text-steel-200' : 'bg-gradient-to-br from-ochre-300 to-ochre-500 text-earth-950'">
                <template v-if="coinOnly">
                    <CoinIcon class="!h-7 !w-7" />
                    <span class="break-words text-lg font-black leading-tight sm:text-xl">送 {{ summary.coinBonus.toLocaleString('en-US') }}<span class="block text-sm">{{ COIN_NAME }}</span></span>
                </template>
                <template v-else>
                    <UIcon name="i-heroicons-ticket" class="h-6 w-6" aria-hidden="true" />
                    <span class="break-words text-lg font-black leading-tight sm:text-xl">{{ summary.ruleText }}</span>
                    <span v-if="summary.coinBonus > 0" class="text-xs font-bold"><CoinAmount :amount="summary.coinBonus" prefix="＋" /></span>
                </template>
                <slot name="stub" />
            </div>
            <div class="min-w-0 flex-1 space-y-1 border-l-2 border-dashed p-3" :class="muted ? 'border-steel-600 bg-steel-900/60' : 'border-ochre-300/60 bg-earth-950'">
                <h3 class="text-base font-bold" :class="muted ? 'text-steel-300' : 'text-ochre-50'">{{ summary.title }}</h3>
                <p v-if="summary.description" class="whitespace-pre-line text-sm" :class="muted ? 'text-steel-300' : 'text-earth-100'">{{ summary.description }}</p>
                <ul v-if="details.length" class="flex flex-wrap gap-1.5 pt-0.5 text-xs">
                    <li v-for="detail in details" :key="detail" class="rounded-full px-2 py-0.5" :class="muted ? 'bg-steel-800 text-steel-300' : 'bg-earth-800 text-ochre-100'">{{ detail }}</li>
                </ul>
                <div v-if="code || $slots.default" class="flex flex-wrap items-center gap-2 pt-1">
                    <template v-if="code">
                        <code class="rounded border border-dashed border-ochre-300/70 px-2 py-0.5 font-mono text-sm tracking-wider text-ochre-50">{{ code }}</code>
                        <UButton size="xs" color="gray" icon="i-heroicons-clipboard-document" label="複製" :aria-label="`複製優惠碼 ${code}`" @click="copyText(code, code)" />
                    </template>
                    <slot />
                </div>
            </div>
        </article>
    </component>
</template>

<script setup lang="ts">
import type { CouponSummary } from "~/types/coupon"
import { COIN_NAME } from "~/utils/coin"
import { isCoinOnlyCoupon } from "~/utils/coupon"

// 給買家看的優惠券卡片（我的優惠券、商店宣傳、結帳選券共用）：票券造型，左側票根顯示優惠內容，右側規則、條件、期間，有優惠碼時可一鍵複製
// 只送模幣的券票根顯示模幣圖示與枚數，有加碼送模幣的券在票根下方多一行「＋N 模幣」
// default slot 放狀態等補充，stub slot 放在票根優惠內容下方（例如結帳的折抵金額）
// 可用的券外面套 GlowBorder 吸睛（glow 關掉就不套，例如結帳頁未選的券），不能用的券（muted）灰色、不加光暈
const props = withDefaults(defineProps<{
    summary: CouponSummary
    code?: string | null
    muted?: boolean //不能用的券（已過期、已用完）
    glow?: boolean
}>(), { code: null, muted: false, glow: true })

const glowing = computed(() => props.glow && !props.muted)
const coinOnly = computed(() => isCoinOnlyCoupon(props.summary))

const GlowBorder = resolveComponent('GlowBorder')
const { copyText } = useCopyText()
const { formatDateYYYYMMDD } = useDate()
const details = computed(() => {
    const { startsAt, endsAt } = props.summary
    const period = endsAt
        ? `使用期限：${startsAt ? `${formatDateYYYYMMDD(startsAt)} ～ ` : '即日起 ～ '}${formatDateYYYYMMDD(new Date(new Date(endsAt).getTime() - 1))}`
        : startsAt ? `${formatDateYYYYMMDD(startsAt)} 起可使用` : ''
    return [...props.summary.conditions, ...(period ? [period] : [])]
})
</script>

<style scoped>
/* 票根與內容交界的上下半圓缺口：用遮罩挖空，可用的券會透出 GlowBorder 的漸層 */
.coupon-ticket {
    --notch: 8px;
    -webkit-mask:
        radial-gradient(circle var(--notch) at var(--stub) 0, #0000 98%, #000) top / 100% 51% no-repeat,
        radial-gradient(circle var(--notch) at var(--stub) 100%, #0000 98%, #000) bottom / 100% 51% no-repeat;
    mask:
        radial-gradient(circle var(--notch) at var(--stub) 0, #0000 98%, #000) top / 100% 51% no-repeat,
        radial-gradient(circle var(--notch) at var(--stub) 100%, #0000 98%, #000) bottom / 100% 51% no-repeat;
}
</style>
