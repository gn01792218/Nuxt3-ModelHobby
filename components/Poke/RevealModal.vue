<template>
    <!-- 戳開後的開獎籤：中獎依獎品種類說明去哪裡看（實體獎品與優惠券引導去商店下一筆訂單），銘謝惠顧鼓勵再戳；戳開最後一洞另外多一張「最後一洞獎」籤；站長試玩時說明不會發獎 -->
    <UModal :model-value="!!result" @update:model-value="value => { if (!value) emit('close') }">
        <ModalLayout v-if="result" :title="won ? '恭喜戳中！' : POKE_MISS_LABEL" :icon="won ? 'i-heroicons-trophy' : 'i-heroicons-face-smile'" @close="emit('close')">
            <div class="poke-ticket poke-ticket-in mx-auto max-w-xs rounded-lg px-5 py-6 text-center shadow-md">
                <template v-if="result.prize">
                    <p class="inline-block rounded bg-acent-700 px-3 py-1 text-lg font-black tracking-widest text-ochre-50">{{ result.prize.tier }}</p>
                    <p class="mt-3 break-words text-2xl font-black text-earth-900">{{ result.prize.name }}</p>
                    <p class="mt-1 text-xs font-bold text-earth-700">{{ POKE_PRIZE_TYPE_LABELS[result.prize.type] }}</p>
                </template>
                <template v-else>
                    <p class="text-4xl font-black tracking-[0.4em] text-earth-800">銘謝惠顧</p>
                    <p v-if="!result.lastPrize" class="mt-3 text-sm font-bold text-earth-700">再接再厲，好運在下一洞！</p>
                </template>
            </div>
            <template v-for="entry in entries" :key="entry.key">
                <div v-if="entry.key === 'last'" class="poke-ticket poke-ticket-in mx-auto mt-3 max-w-xs rounded-lg px-5 py-4 text-center shadow-md">
                    <p class="text-sm font-black text-acent-800">你戳開了最後一洞！另外送你</p>
                    <p class="mt-2 inline-block rounded bg-main-700 px-3 py-1 font-black tracking-widest text-main-50">{{ entry.prize.tier }}</p>
                    <p class="mt-2 break-words text-xl font-black text-earth-900">{{ entry.prize.name }}</p>
                    <p class="mt-1 text-xs font-bold text-earth-700">{{ POKE_PRIZE_TYPE_LABELS[entry.prize.type] }}</p>
                </div>
                <p class="mt-3 text-center text-sm text-steel-700 dark:text-steel-200" role="status">{{ entry.message }}</p>
                <p v-if="entry.redeemNote" class="mt-2 rounded-lg bg-ochre-50 px-3 py-2 text-center text-sm text-earth-800 dark:bg-ochre-950/60 dark:text-ochre-100">{{ entry.redeemNote }}</p>
            </template>
            <p v-if="test && !won" class="mt-3 text-center text-sm text-steel-700 dark:text-steel-200" role="status">試玩中，不會扣次數也不會發獎。</p>
            <template #footer>
                <UButton v-if="link && !test" color="primary" :to="link.to" :label="link.label" @click="emit('close')" />
                <UButton color="gray" :variant="link && !test ? 'soft' : 'solid'" :label="closeLabel" @click="emit('close')" />
            </template>
        </ModalLayout>
    </UModal>
</template>

<script setup lang="ts">
import type { PokeWinStatus, PublicPokePrize } from '~/types/pokeGame'
import { describePokePhysicalRedeem, POKE_MISS_LABEL, POKE_PRIZE_TYPE_LABELS } from '~/utils/pokeGame'

interface RevealWin { prize: PublicPokePrize, status: PokeWinStatus | null, kitGiftId: number | null }
const props = defineProps<{
    result: { prize: PublicPokePrize | null, status: PokeWinStatus | null, kitGiftId: number | null, lastPrize?: RevealWin | null } | null
    test?: boolean //站長試玩：不發獎，不顯示前往連結
    canContinue?: boolean //還能再戳：關閉按鈕改成「再戳一洞」
}>()
const emit = defineEmits<{ close: [] }>()

const closeLabel = computed(() => props.canContinue ? '再戳一洞' : '關閉')

// 這次拿到的獎：洞裡的獎＋最後一洞獎
const wins = computed<(RevealWin & { key: 'hole' | 'last' })[]>(() => {
    const result = props.result
    if (!result) return []
    return [
        ...(result.prize ? [{ key: 'hole' as const, prize: result.prize, status: result.status, kitGiftId: result.kitGiftId }] : []),
        ...(result.lastPrize ? [{ key: 'last' as const, ...result.lastPrize }] : []),
    ]
})
const won = computed(() => wins.value.length > 0)

// 每個獎去哪裡看；站長寫的兌換說明（例如尺寸、顏色隨機）只有實體獎品有
function describeWin(win: RevealWin): string {
    if (props.test) return win.prize.type === 'physical' ? `試玩中：正式開盤時，${describePokePhysicalRedeem(win.prize.redeemBy)}` : '試玩中：正式開盤時，這個獎品會自動發出。'
    if (win.status === 'issue') return '獎品暫時無法自動發出，站長會盡快幫你處理，可以在「我的禮物」查看進度。'
    if (win.prize.type === 'coupon') return '優惠券已經放進「優惠券與購物金」，下次結帳就能用。'
    if (win.prize.type === 'kit') return '數位套件已經送到「我的禮物」，現在就能拆開來組裝。'
    return describePokePhysicalRedeem(win.prize.redeemBy)
}
const entries = computed(() => wins.value.map(win => ({
    key: win.key,
    prize: win.prize,
    message: describeWin(win),
    redeemNote: win.prize.type === 'physical' ? win.prize.redeemNote : '',
})))

//主要按鈕：優惠券與實體獎品都要下一筆訂單才用得到，直接帶去商店（有實體獎品時優先）；套件帶去拆禮物
function linkOf(win: RevealWin): { to: string, label: string } {
    if (win.status === 'granted' && win.prize.type === 'coupon') return { to: '/shop', label: '去商店用優惠券' }
    if (win.status === 'pending' && win.prize.type === 'physical') return { to: '/shop', label: '去商店挑一件，獎品一起寄' }
    if (win.status === 'granted' && win.kitGiftId) return { to: `/User/Gifts/${win.kitGiftId}`, label: '拆開禮物' }
    return { to: '/User/Gifts', label: '查看我的禮物' }
}
const link = computed(() => {
    if (!wins.value.length) return null
    return linkOf(wins.value.find(win => win.status === 'pending' && win.prize.type === 'physical') ?? wins.value[0]!)
})
</script>

<style scoped>
/* 籤紙：米黃底、上下鋸齒邊 */
.poke-ticket {
    background: theme('colors.ochre.50');
    --tooth: 8px;
    -webkit-mask: conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) 50% / var(--tooth) 100%, conic-gradient(from 135deg at top, #0000, #000 1deg 89deg, #0000 90deg) 50% / var(--tooth) 100%;
    -webkit-mask-composite: source-in;
    mask: conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) 50% / var(--tooth) 100%, conic-gradient(from 135deg at top, #0000, #000 1deg 89deg, #0000 90deg) 50% / var(--tooth) 100%;
    mask-composite: intersect;
}
.poke-ticket-in {
    animation: poke-ticket-in 0.45s cubic-bezier(0.34, 1.56, 0.64, 1);
}
@keyframes poke-ticket-in {
    from { transform: translateY(24px) rotate(-6deg) scale(0.8); opacity: 0; }
    to { transform: none; opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
    .poke-ticket-in { animation: none; }
}
</style>
