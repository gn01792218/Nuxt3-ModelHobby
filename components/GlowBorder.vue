<template>
    <div class="glow-border relative p-[3px]" :class="{ 'glow-border--gold': tone === 'gold' }">
        <slot />
    </div>
</template>

<script setup lang="ts">
// 吸睛用的旋轉漸層外框＋呼吸光暈；圓角由呼叫端用 class 設在外層，內容自己設背景與稍小的圓角。系統設定減少動態時停用動畫
// tone：mixed 粉紅藍棕多色（預設），gold 赭黃大地色系（例如優惠券）
withDefaults(defineProps<{ tone?: 'mixed' | 'gold' }>(), { tone: 'mixed' })
</script>

<style scoped>
@property --glow-angle {
    syntax: '<angle>';
    inherits: false;
    initial-value: 0deg;
}

.glow-border {
    background: conic-gradient(
        from var(--glow-angle),
        theme('colors.acent.400'),
        theme('colors.main.300'),
        theme('colors.earth.300'),
        theme('colors.acent.500'),
        theme('colors.main.400'),
        theme('colors.acent.400')
    );
    animation: glow-spin 3s linear infinite, glow-pulse 2.4s ease-in-out infinite;
}

.glow-border--gold {
    background: conic-gradient(
        from var(--glow-angle),
        theme('colors.ochre.300'),
        theme('colors.earth.300'),
        theme('colors.ochre.500'),
        theme('colors.ochre.200'),
        theme('colors.earth.400'),
        theme('colors.ochre.300')
    );
    animation: glow-spin 3s linear infinite, glow-pulse-gold 2.4s ease-in-out infinite;
}

@keyframes glow-spin {
    to { --glow-angle: 360deg; }
}

@keyframes glow-pulse {
    0%, 100% { box-shadow: 0 0 8px 0 theme('colors.acent.500' / 40%); }
    50% { box-shadow: 0 0 22px 4px theme('colors.acent.400' / 70%); }
}

@keyframes glow-pulse-gold {
    0%, 100% { box-shadow: 0 0 8px 0 theme('colors.ochre.500' / 30%); }
    50% { box-shadow: 0 0 20px 3px theme('colors.ochre.400' / 55%); }
}

@media (prefers-reduced-motion: reduce) {
    .glow-border,
    .glow-border--gold {
        animation: none;
    }
}
</style>
