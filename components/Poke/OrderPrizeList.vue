<template>
    <!-- 洞洞樂實體獎品隨訂單寄出的清單：結帳頁（這筆會一起寄）、訂單明細、站長訂單管理（記得一起包）共用 -->
    <div v-if="prizes.length" class="rounded-lg bg-acent-950/50 px-3 py-2 text-sm text-acent-100 ring-1 ring-acent-700/60">
        <p class="flex items-center gap-1.5 font-bold">
            <UIcon name="i-heroicons-gift-solid" class="h-4 w-4 shrink-0 text-acent-300" aria-hidden="true" />
            {{ title }}
        </p>
        <ul class="mt-1 space-y-0.5 pl-5">
            <li v-for="prize in prizes" :key="prize.holeId">
                <span class="text-acent-200">{{ prize.tier }}</span>｜{{ prize.name }}
                <span v-if="prize.redeemNote" class="block text-xs text-acent-100/90">{{ prize.redeemNote }}</span>
            </li>
        </ul>
        <p v-if="$slots.default" class="mt-1 text-xs text-acent-100/90"><slot /></p>
    </div>
</template>

<script setup lang="ts">
import type { PokeOrderPrize } from '~/types/pokeGame'

defineProps<{
    prizes: PokeOrderPrize[]
    title: string
}>()
</script>
