<template>
    <!-- 商店與購物車頂部：提醒洞洞樂實體獎品等著跟下一筆訂單一起寄，促進下一次購買；資料來自頭像選單的會員摘要（usePokeNotice） -->
    <div v-if="count > 0" class="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-acent-950/70 px-4 py-3 text-sm text-acent-50 ring-1 ring-acent-600/60">
        <UIcon name="i-heroicons-gift-solid" class="h-5 w-5 shrink-0 text-acent-300" aria-hidden="true" />
        <p class="min-w-0 flex-1">
            <span class="font-bold">你有 {{ count }} 個洞洞樂獎品等著寄出</span>，下一筆需要寄送或面交的訂單會自動一起附上。
            <span v-if="deadline" class="text-ochre-200">最早的一個請於 {{ deadline }}（含當天）前下單。</span>
        </p>
        <NuxtLink to="/User/Gifts" class="shrink-0 font-bold text-acent-200 underline hover:text-acent-100">看我的獎品</NuxtLink>
    </div>
</template>

<script setup lang="ts">
import usePokeNotice from '~/composables/usePokeNotice'
import { formatPokeRedeemDate } from '~/utils/pokeGame'

const { pokePendingPrizes } = usePokeNotice()
const count = computed(() => pokePendingPrizes.value?.count ?? 0)
const deadline = computed(() => pokePendingPrizes.value?.nearestRedeemBy ? formatPokeRedeemDate(pokePendingPrizes.value.nearestRedeemBy) : '')
</script>
