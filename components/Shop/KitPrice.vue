<template>
    <!-- 數位套件的價格：現金售價（有上架才有）與模幣兌換價，兩者都有時並排顯示；商店卡片、推薦列表與商品頁共用 -->
    <span class="inline-flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <ShopPrice v-if="kit.price !== null" :price="kit.price" :size="size" :class="colors.price" />
        <span v-if="kit.price !== null && kit.coinPrice !== null" class="text-xs" :class="colors.muted">或</span>
        <CoinAmount v-if="kit.coinPrice !== null" :amount="kit.coinPrice" class="font-mono font-black" :class="[colors.coin, COIN_SIZE_CLASSES[size]]" />
    </span>
</template>

<script setup lang="ts">
import type { ShopKit } from '~/types/digitalKit'

// tone：dark 用在固定深色的頁面，adaptive 用在跟著淺色/深色模式的彈窗
const props = withDefaults(defineProps<{
    kit: Pick<ShopKit, 'price' | 'coinPrice'>
    size?: 'xs' | 'sm' | 'lg' // xs：窄欄小列表
    tone?: 'dark' | 'adaptive'
}>(), { size: 'sm', tone: 'dark' })

const TONES = {
    dark: { price: '', muted: 'text-steel-300', coin: 'text-ochre-300' },
    adaptive: { price: '!text-acent-700 dark:!text-acent-300', muted: 'text-steel-600 dark:text-steel-300', coin: 'text-ochre-700 dark:text-ochre-300' },
}
const colors = computed(() => TONES[props.tone])
const COIN_SIZE_CLASSES = { xs: 'text-xs', sm: 'text-sm sm:text-base', lg: 'text-xl sm:text-2xl' }
</script>
