<template>
    <!-- 結帳頁的洞洞樂金錢加購：站長打開才顯示；付的錢確認入帳後全數變成購物金，再送 1 次戳洞機會 -->
    <PanelCard v-if="offer" class="space-y-3">
        <div class="flex flex-wrap items-center gap-3">
            <h2 class="flex-1 font-bold text-steel-50">洞洞樂加購</h2>
            <div class="flex items-center gap-1" role="group" aria-label="加購次數">
                <UButton color="gray" variant="soft" icon="i-heroicons-minus" :disabled="count <= 0" aria-label="少加購 1 次" @click="count = count - 1" />
                <output class="w-10 text-center text-lg font-black text-steel-50" aria-live="polite">{{ count }}</output>
                <UButton color="gray" variant="soft" icon="i-heroicons-plus" :disabled="count >= offer.maxPerOrder" aria-label="多加購 1 次" @click="count = count + 1" />
            </div>
        </div>
        <p class="text-sm text-steel-200">
            每次 NT$ {{ offer.price.toLocaleString('en-US') }}，站長確認入帳後<strong class="text-ochre-200">全額回饋 NT$ {{ offer.price.toLocaleString('en-US') }} 購物金</strong>，再送 1 次戳洞機會（每筆最多 {{ offer.maxPerOrder }} 次）。
        </p>
        <p v-if="count" class="text-sm font-bold text-ochre-200" role="status">加購 {{ count }} 次：付 NT$ {{ (offer.price * count).toLocaleString('en-US') }}，入帳後拿回 NT$ {{ (offer.price * count).toLocaleString('en-US') }} 購物金＋{{ count }} 次。</p>
        <p v-else-if="suggestion" class="flex items-start gap-1.5 text-sm text-ochre-100">
            <UIcon name="i-heroicons-light-bulb" class="mt-0.5 h-4 w-4 shrink-0 text-ochre-300" aria-hidden="true" />
            <span>還差 NT$ {{ suggestion.toLocaleString('en-US') }} 才滿額送下一次，加 NT$ {{ offer.price.toLocaleString('en-US') }} 就能多戳 1 次（錢會回到購物金）。</span>
        </p>
        <p class="text-xs text-steel-300">購物金下次結帳折抵商品金額、不過期；取消訂單不會回饋，退款時加購的錢退回、回饋的購物金與次數一起收回。</p>
    </PanelCard>
</template>

<script setup lang="ts">
import { getPokeBuySuggestion, type PokeBuyOffer } from '~/utils/storeCredit'

const props = defineProps<{
    amount: number //商品金額（扣掉優惠、不含運費），算滿額送次數用
    offer: PokeBuyOffer | null //結帳資料帶來的最新加購設定，null 代表沒開放
}>()
const count = defineModel<number>({ required: true })
const { siteSettings } = useSiteSettings()

const offer = computed(() => props.offer)
const suggestion = computed(() => offer.value ? getPokeBuySuggestion(props.amount, siteSettings.value.pokeSpendPerChance, offer.value.price) : null)
//站長改了上限或關掉加購時，已選的次數跟著縮回
watch(offer, (value) => {
    if (!value) count.value = 0
    else if (count.value > value.maxPerOrder) count.value = value.maxPerOrder
}, { immediate: true })
</script>
