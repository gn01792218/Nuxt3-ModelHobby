<template>
    <div class="glow-border relative p-[3px]">
        <slot />
    </div>
</template>

<script setup lang="ts">
// 吸睛用的旋轉漸層外框＋呼吸光暈；圓角由呼叫端用 class 設在外層，內容自己設背景與稍小的圓角。系統設定減少動態時停用動畫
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

@keyframes glow-spin {
    to { --glow-angle: 360deg; }
}

@keyframes glow-pulse {
    0%, 100% { box-shadow: 0 0 8px 0 theme('colors.acent.500' / 40%); }
    50% { box-shadow: 0 0 22px 4px theme('colors.acent.400' / 70%); }
}

@media (prefers-reduced-motion: reduce) {
    .glow-border {
        animation: none;
    }
}
</style>
