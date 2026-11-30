<template>
    <NuxtLink :to="to" class="group inline-flex transition-transform duration-200 hover:scale-105 active:scale-100">
        <GlowBorder class="rounded-xl">
            <span class="relative flex items-center gap-2 overflow-hidden rounded-[10px] bg-main-700 px-5 py-2.5 font-bold text-white">
                <span class="sale-button__shine" aria-hidden="true" />
                <UIcon name="i-heroicons-shopping-bag" class="h-5 w-5 shrink-0 group-hover:animate-bounce" />
                <span>{{ label }}</span>
            </span>
        </GlowBorder>
    </NuxtLink>
</template>

<script setup lang="ts">
// 吸引點擊的販售中按鈕：GlowBorder 外框＋定時掃光；系統設定減少動態時停用掃光
defineProps<{
    to: string
    label: string
}>()
</script>

<style scoped>
.sale-button__shine {
    position: absolute;
    inset: 0;
    width: 40%;
    background: linear-gradient(100deg, transparent, theme('colors.main.50' / 45%), transparent);
    transform: translateX(-150%) skewX(-20deg);
    animation: sale-shine 3.5s ease-in-out infinite;
}

@keyframes sale-shine {
    0%, 60% { transform: translateX(-150%) skewX(-20deg); }
    100% { transform: translateX(350%) skewX(-20deg); }
}

@media (prefers-reduced-motion: reduce) {
    .sale-button__shine {
        animation: none;
    }
}
</style>
