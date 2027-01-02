<template>
    <!-- 我的禮物頁：在洞洞樂戳中的獎品與發獎狀態（實體獎品看兌換期限、附在哪筆訂單與寄送進度）；沒有中過獎就不顯示 -->
    <section v-if="wins?.length" aria-labelledby="poke-wins-title" class="space-y-3">
        <h2 id="poke-wins-title" class="flex items-center gap-2 text-lg font-bold text-steel-50">
            <UIcon name="i-heroicons-squares-plus-solid" class="h-5 w-5 text-ochre-300" aria-hidden="true" />洞洞樂戳中的獎品
        </h2>
        <ul class="space-y-2">
            <li v-for="win in wins" :key="win.holeId" class="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl bg-earth-900 p-3 ring-1 ring-earth-700">
                <span class="shrink-0 rounded bg-acent-700 px-2 py-0.5 text-xs font-bold text-ochre-50">{{ win.tier }}</span>
                <span class="min-w-0 flex-1">
                    <TruncateText :text="win.name" class="font-bold text-steel-50" />
                    <span class="block text-xs text-earth-200">「{{ win.boardTitle }}」・{{ formatMemberDate(win.pokedAt) }} 戳中・{{ POKE_PRIZE_TYPE_LABELS[win.type] }}</span>
                </span>
                <span class="shrink-0 rounded px-2 py-0.5 text-xs font-bold" :class="statusClass(win.status)">{{ statusText(win) }}</span>
                <!-- 實體獎品：等下單時提醒期限與說明並帶去商店，已附上訂單的連到訂單 -->
                <div v-if="win.type === 'physical' && (win.status === 'pending' || win.redeemNote || win.orderNo)" class="w-full space-y-1 text-xs text-earth-100">
                    <p v-if="win.status === 'pending'">{{ describePokePhysicalRedeem(win.redeemBy) }} <NuxtLink to="/shop" class="font-bold text-acent-200 underline">去商店挑一件</NuxtLink></p>
                    <p v-if="win.redeemNote" class="text-earth-200">說明：{{ win.redeemNote }}</p>
                    <p v-if="win.orderNo"><NuxtLink :to="`/shop/order/${win.orderNo}`" class="text-acent-200 underline">訂單 {{ win.orderNo }}</NuxtLink></p>
                </div>
            </li>
        </ul>
    </section>
</template>

<script setup lang="ts">
import usePokeGameAPI from '~/composables/api/usePokeGameAPI'
import type { MyPokeWin, PokeWinDisplayStatus } from '~/types/pokeGame'
import { formatMemberDate } from '~/utils/member'
import { describePokePhysicalRedeem, POKE_PRIZE_TYPE_LABELS, POKE_WIN_STATUS_LABELS } from '~/utils/pokeGame'

const { getMyPokeWins } = usePokeGameAPI()
const wins = ref<MyPokeWin[] | null>(null)
onMounted(async () => {
    wins.value = await getMyPokeWins()
})

// 會員看的狀態文字：自動發出的券與套件寫去哪裡看，待處理的說明站長會處理
function statusText(win: MyPokeWin): string {
    if (win.status === 'granted') return win.type === 'coupon' ? '已放進優惠券與購物金' : '已送到我的禮物'
    if (win.status === 'issue') return '站長處理中'
    return POKE_WIN_STATUS_LABELS[win.status]
}
// 狀態顏色：等買家下單（桃紅，要行動）、站長處理中（赭黃）、隨訂單寄送中（藍）、作廢或過期（灰）、已完成（綠）
function statusClass(status: PokeWinDisplayStatus): string {
    if (status === 'pending') return 'bg-acent-300 text-acent-950'
    if (status === 'issue') return 'bg-ochre-300 text-ochre-950'
    if (status === 'attached') return 'bg-main-300 text-main-950'
    if (status === 'forfeited' || status === 'expired') return 'bg-steel-600 text-white'
    return 'bg-olive-600 text-white'
}
</script>
