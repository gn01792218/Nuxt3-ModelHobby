<template>
    <!-- 洞洞樂格子上的原創小圖案（柑仔店紙盒的印刷圖）：粗黑邊＋鮮豔色塊；純裝飾，不報讀 -->
    <svg viewBox="0 0 24 24" class="poke-motif" aria-hidden="true" focusable="false">
        <g stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round" class="stroke-earth-950">
            <!-- 包裝糖果 -->
            <template v-if="kind === 0">
                <path d="M3 8 L7 12 L3 16 Z M21 8 L17 12 L21 16 Z" class="fill-ochre-300" />
                <ellipse cx="12" cy="12" rx="5.5" ry="4.2" class="fill-acent-500" />
                <path d="M9.5 10 Q12 12 9.5 14 M13 9 Q15.5 12 13 15" fill="none" class="stroke-acent-50" />
            </template>
            <!-- 星星 -->
            <template v-else-if="kind === 1">
                <path d="M12 2.8 L14.6 8.9 L21.2 9.4 L16.2 13.7 L17.8 20.2 L12 16.7 L6.2 20.2 L7.8 13.7 L2.8 9.4 L9.4 8.9 Z" class="fill-ochre-300" />
                <circle cx="10" cy="12" r="0.9" class="fill-earth-950" stroke="none" />
                <circle cx="14" cy="12" r="0.9" class="fill-earth-950" stroke="none" />
                <path d="M10.5 14.3 Q12 15.5 13.5 14.3" fill="none" />
            </template>
            <!-- 火箭 -->
            <template v-else-if="kind === 2">
                <path d="M12 2.5 C16 5.5 16.5 11 15 16 L9 16 C7.5 11 8 5.5 12 2.5 Z" class="fill-main-100" />
                <path d="M9 12.5 L5.5 17 L9 16.5 Z M15 12.5 L18.5 17 L15 16.5 Z" class="fill-acent-500" />
                <circle cx="12" cy="9" r="2" class="fill-main-400" />
                <path d="M10 16.5 L12 21.5 L14 16.5 Z" class="fill-ochre-400" />
            </template>
            <!-- 禮物盒 -->
            <template v-else-if="kind === 3">
                <rect x="4" y="9" width="16" height="11.5" rx="1" class="fill-main-400" />
                <rect x="3" y="6.5" width="18" height="4" rx="1" class="fill-main-300" />
                <path d="M12 6.5 V20.5" class="stroke-ochre-300" stroke-width="2.6" />
                <path d="M12 6.5 C9 2.5 5.5 5 8 6.5 Z M12 6.5 C15 2.5 18.5 5 16 6.5 Z" class="fill-ochre-300" />
            </template>
            <!-- 棒棒糖 -->
            <template v-else-if="kind === 4">
                <path d="M12 14 V22" class="stroke-earth-700" stroke-width="2" />
                <circle cx="12" cy="9" r="6.5" class="fill-olive-300" />
                <path d="M12 9 m0 -1.5 a1.5 1.5 0 1 1 -1.5 1.5 a3 3 0 0 1 3 -3 a4.5 4.5 0 0 1 4.5 4.5" fill="none" class="stroke-acent-600" />
            </template>
            <!-- 氣球 -->
            <template v-else-if="kind === 5">
                <ellipse cx="12" cy="9.5" rx="6" ry="7" class="fill-acent-400" />
                <path d="M11 16.3 L12 18 L13 16.3 Z" class="fill-acent-400" />
                <path d="M12 18 Q10 20 12.5 22" fill="none" />
                <ellipse cx="9.8" cy="7" rx="1.3" ry="2" class="fill-acent-100" stroke="none" />
            </template>
            <!-- 小機器人 -->
            <template v-else-if="kind === 6">
                <path d="M12 3.5 V6.5" />
                <circle cx="12" cy="3" r="1.2" class="fill-acent-500" />
                <rect x="5" y="6.5" width="14" height="12" rx="3" class="fill-steel-200" />
                <circle cx="9.3" cy="12" r="1.8" class="fill-ochre-300" />
                <circle cx="14.7" cy="12" r="1.8" class="fill-ochre-300" />
                <path d="M9.5 16 H14.5" />
            </template>
            <!-- 模型零件框（框架上掛著零件） -->
            <template v-else-if="kind === 7">
                <rect x="3" y="4" width="18" height="16" rx="1" fill="none" class="stroke-earth-950" stroke-width="1.8" />
                <path d="M3 12 H21 M12 4 V20" class="stroke-steel-500" />
                <circle cx="7.5" cy="8" r="2.2" class="fill-main-300" />
                <rect x="14" y="6" width="4" height="4" rx="0.8" class="fill-acent-400" />
                <path d="M5.5 17.5 L7.5 14 L9.5 17.5 Z" class="fill-ochre-300" />
                <rect x="14.5" y="14.5" width="3" height="4" rx="1.5" class="fill-olive-400" />
            </template>
            <!-- 愛心 -->
            <template v-else-if="kind === 8">
                <path d="M12 20 C4 14.5 3 10 5 7.5 C7 5 10.5 5.5 12 8.3 C13.5 5.5 17 5 19 7.5 C21 10 20 14.5 12 20 Z" class="fill-acent-500" />
                <path d="M7.5 9 Q8 7.8 9.3 7.6" fill="none" class="stroke-acent-100" />
            </template>
            <!-- 畫筆 -->
            <template v-else-if="kind === 9">
                <path d="M15.5 3.5 L20.5 8.5 L11 18 L6 13 Z" class="fill-main-400" />
                <path d="M6 13 L11 18 L8 20.5 C6 21.5 3 21 3 21 C3 21 2.5 18 3.5 16 Z" class="fill-ochre-200" />
                <path d="M3 21 L5.5 18.5" class="stroke-acent-600" stroke-width="2.2" />
            </template>
            <!-- 骰子 -->
            <template v-else-if="kind === 10">
                <rect x="4" y="4" width="16" height="16" rx="3.5" class="fill-ochre-50" />
                <circle cx="8.5" cy="8.5" r="1.4" class="fill-acent-600" stroke="none" />
                <circle cx="12" cy="12" r="1.4" class="fill-earth-950" stroke="none" />
                <circle cx="15.5" cy="15.5" r="1.4" class="fill-earth-950" stroke="none" />
            </template>
            <!-- 小花 -->
            <template v-else-if="kind === 11">
                <circle cx="12" cy="6.5" r="3.3" class="fill-acent-300" />
                <circle cx="17.2" cy="10.3" r="3.3" class="fill-acent-300" />
                <circle cx="15.2" cy="16.4" r="3.3" class="fill-acent-300" />
                <circle cx="8.8" cy="16.4" r="3.3" class="fill-acent-300" />
                <circle cx="6.8" cy="10.3" r="3.3" class="fill-acent-300" />
                <circle cx="12" cy="12" r="3" class="fill-ochre-300" />
            </template>
            <!-- 小魚 -->
            <template v-else-if="kind === 12">
                <path d="M3 12 C6 6.5 14 6 17 12 C14 18 6 17.5 3 12 Z" class="fill-main-300" />
                <path d="M17 12 L21.5 8 L21.5 16 Z" class="fill-ochre-400" />
                <circle cx="7.5" cy="11" r="1" class="fill-earth-950" stroke="none" />
                <path d="M11 9.5 Q12.5 12 11 14.5" fill="none" />
            </template>
            <!-- 太陽 -->
            <template v-else>
                <path d="M12 1.5 V4 M12 20 V22.5 M1.5 12 H4 M20 12 H22.5 M4.6 4.6 L6.3 6.3 M17.7 17.7 L19.4 19.4 M4.6 19.4 L6.3 17.7 M17.7 6.3 L19.4 4.6" class="stroke-acent-600" stroke-width="1.8" />
                <circle cx="12" cy="12" r="6" class="fill-ochre-300" />
                <circle cx="10" cy="11" r="0.9" class="fill-earth-950" stroke="none" />
                <circle cx="14" cy="11" r="0.9" class="fill-earth-950" stroke="none" />
                <path d="M9.8 13.6 Q12 15.6 14.2 13.6" fill="none" />
            </template>
        </g>
    </svg>
</template>

<script setup lang="ts">
// kind：0～13 對應不同圖案（超出範圍顯示太陽）；由盤面依洞的位置決定，SSR 與瀏覽器端一致
defineProps<{ kind: number }>()
</script>

<style scoped>
.poke-motif {
    filter: drop-shadow(1px 1.5px 0 rgb(0 0 0 / 0.25));
}
</style>
