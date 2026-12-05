<template>
    <!-- 軍風「出清中」緞帶：模型有上架中商品時，點了直接前往商品頁；阻止冒泡，避免同時觸發外層卡片/列的前往展示頁 -->
    <!-- corner：斜掛在卡片右下角（外層需 relative + overflow-hidden）；chip：排行列等窄空間用的斜切小標籤 -->
    <div v-if="variant === 'corner'" class="pointer-events-none absolute bottom-0 right-0 z-20 h-32 w-32 overflow-hidden">
        <NuxtLink
            :to="to"
            class="sale-ribbon pointer-events-auto absolute left-[17px] top-[82px] block w-40 -rotate-45 py-1 text-center text-xs font-black tracking-[0.3em] text-white"
            aria-label="出清中，前往商品頁"
            @click.stop
        >
            出清中
        </NuxtLink>
    </div>
    <NuxtLink
        v-else
        :to="to"
        class="sale-ribbon relative inline-flex min-h-6 -skew-x-12 items-center px-2.5 text-xs font-black tracking-widest text-white"
        aria-label="出清中，前往商品頁"
        @click.stop
    >
        <span class="skew-x-12">出清中</span>
    </NuxtLink>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
    to: string
    variant?: 'corner' | 'chip'
}>(), {
    variant: 'corner',
})
</script>

<style scoped>
/* 封條質感：粉紅底＋上下警示斜紋邊，掠過的反光吸引目光 */
.sale-ribbon {
    overflow: hidden;
    background-color: theme('colors.acent.700');
    border-block: 3px solid transparent;
    border-image: repeating-linear-gradient(45deg, theme('colors.earth.300') 0 4px, theme('colors.olive.950') 4px 8px) 3;
    box-shadow: 0 2px 6px rgb(0 0 0 / 0.45);
}
.sale-ribbon::after {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(100deg, transparent 30%, rgb(255 255 255 / 0.35) 50%, transparent 70%);
    transform: translateX(-120%);
    animation: sale-ribbon-shine 3.2s ease-in-out infinite;
    pointer-events: none;
}
@keyframes sale-ribbon-shine {
    0%, 60% { transform: translateX(-120%); }
    100% { transform: translateX(120%); }
}
@media (prefers-reduced-motion: reduce) {
    .sale-ribbon::after {
        animation: none;
        display: none;
    }
}
</style>
