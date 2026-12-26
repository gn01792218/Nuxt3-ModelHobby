<template>
    <article class="flex gap-3 rounded-xl p-3 ring-1" :class="muted ? 'bg-steel-900/40 ring-steel-600/40' : 'bg-olive-900/50 ring-olive-500/50'">
        <UIcon name="i-heroicons-ticket" class="mt-0.5 h-6 w-6 shrink-0" :class="muted ? 'text-steel-400' : 'text-olive-200'" aria-hidden="true" />
        <div class="min-w-0 flex-1 space-y-1">
            <div class="flex flex-wrap items-baseline justify-between gap-x-2">
                <h3 class="font-bold" :class="muted ? 'text-steel-300' : 'text-steel-50'">{{ summary.title }}</h3>
                <span class="text-sm font-bold" :class="muted ? 'text-steel-300' : 'text-acent-300'">{{ summary.ruleText }}</span>
            </div>
            <p v-if="summary.description" class="whitespace-pre-line text-sm text-steel-200">{{ summary.description }}</p>
            <ul v-if="details.length" class="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-steel-300">
                <li v-for="detail in details" :key="detail">{{ detail }}</li>
            </ul>
            <div v-if="code || $slots.default" class="flex flex-wrap items-center gap-2 pt-1">
                <template v-if="code">
                    <code class="rounded border border-dashed border-olive-300/70 px-2 py-0.5 font-mono text-sm tracking-wider text-steel-50">{{ code }}</code>
                    <UButton size="xs" color="gray" icon="i-heroicons-clipboard-document" label="複製" :aria-label="`複製優惠碼 ${code}`" @click="copyText(code, code)" />
                </template>
                <slot />
            </div>
        </div>
    </article>
</template>

<script setup lang="ts">
import type { CouponSummary } from "~/types/coupon"

// 給買家看的優惠券卡片（我的優惠券、商店宣傳共用）：規則、條件、期間，有優惠碼時可一鍵複製；default slot 放狀態等補充
const props = withDefaults(defineProps<{
    summary: CouponSummary
    code?: string | null
    muted?: boolean //不能用的券（已過期、已用完）
}>(), { code: null, muted: false })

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
