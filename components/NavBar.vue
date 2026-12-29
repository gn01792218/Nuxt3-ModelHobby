<template>
    <!-- 連結樣式與對比說明見 NavPillLink.vue；捲動後的半透明頁首底也以最差情況維持 4.5:1 以上 -->
    <nav aria-label="主選單">
        <ul class="flex items-center gap-1">
            <li v-for="nav in mainNavs" :key="nav.to">
                <NavPillLink :item="nav" :active="isActive(nav.to)" dense />
            </li>
        </ul>
    </nav>
</template>

<script setup lang="ts">
const { mainNavs, isActive } = useSiteNav()
</script>
