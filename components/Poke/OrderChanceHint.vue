<template>
    <!-- 結帳與訂單頁的洞洞樂提示：入帳前顯示可以拿幾次（結帳頁另外提示再買多少多 1 次），入帳後顯示實際送了幾次 -->
    <p v-if="text" class="flex items-start gap-1.5 rounded-lg bg-ochre-950/60 px-3 py-2 text-sm text-ochre-100 ring-1 ring-ochre-700/60">
        <UIcon name="i-heroicons-squares-plus-solid" class="mt-0.5 h-4 w-4 shrink-0 text-ochre-300" aria-hidden="true" />
        <span>
            {{ text }}
            <NuxtLink v-if="showLink" :to="POKE_PAGE_PATH" class="font-bold text-ochre-200 underline">去戳洞洞樂</NuxtLink>
        </span>
    </p>
</template>

<script setup lang="ts">
import { describeOrderPokeChances, POKE_PAGE_PATH } from '~/utils/pokeGame'

const props = defineProps<{
    amount: number //商品金額（扣掉優惠、不含運費）
    paid?: boolean //已確認入帳
    awarded?: { awarded: number, revoked: boolean } | null //入帳時實際送的次數
    showNext?: boolean //結帳頁：提示再買多少多 1 次
    bought?: number //金錢加購的次數（確認入帳時跟滿額送的一起送）
}>()
const { siteSettings } = useSiteSettings()

const text = computed(() => {
    if (props.awarded) return props.awarded.revoked ? `訂單已退款，這筆送的 ${props.awarded.awarded} 次洞洞樂機會已收回。` : `這筆訂單送了你 ${props.awarded.awarded} 次洞洞樂機會！`
    if (props.paid || !siteSettings.value.pokeGameEnabled) return ''
    const hint = describeOrderPokeChances(props.amount, siteSettings.value.pokeSpendPerChance)
    const bought = props.bought ?? 0
    const total = (hint?.chances ?? 0) + bought
    const next = props.showNext && hint ? `（再買 NT$ ${hint.toNext.toLocaleString('en-US')} 可以多 1 次）` : ''
    if (total) return `站長確認入帳後可以獲得 ${total} 次洞洞樂機會${bought ? `（含加購 ${bought} 次）` : ''}${next}。`
    return props.showNext && hint ? `再買 NT$ ${hint.toNext.toLocaleString('en-US')}，確認入帳後就能戳 1 次洞洞樂。` : ''
})
const showLink = computed(() => !!props.awarded && !props.awarded.revoked && siteSettings.value.pokeGameEnabled)
</script>
