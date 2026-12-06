<template>
    <!-- 文字色要在頁首深藍底（含捲動後的半透明底）上維持 4.5:1 以上對比：一般項目 main-50、目前頁面 acent-50 疊在 acent-300/20 膠囊底上 -->
    <nav aria-label="主選單">
        <ul class="flex items-center gap-1">
            <li v-for="nav in mainNavs" :key="nav.to">
                <NuxtLink :to="nav.to" :aria-current="isActive(nav.to) ? 'page' : undefined"
                    class="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300 motion-reduce:transition-none"
                    :class="isActive(nav.to) ? 'bg-acent-300/20 text-acent-50 ring-1 ring-inset ring-acent-300/50' : 'text-main-50 hover:bg-main-50/10'">
                    <UIcon :name="nav.icon" class="h-4 w-4" aria-hidden="true" />
                    <span>{{ nav.label }}</span>
                </NuxtLink>
            </li>
        </ul>
    </nav>
</template>

<script setup lang="ts">
const { mainNavs, isActive } = useSiteNav()
</script>
