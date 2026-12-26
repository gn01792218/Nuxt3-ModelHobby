<template>
    <!-- 頁首購物車：件數在瀏覽器讀回購物車後才顯示（SSR 沒有購物車內容） -->
    <NuxtLink :to="cartNav.to" :aria-label="count ? `${cartNav.label}，${count} 件商品` : cartNav.label" :aria-current="isCurrent ? 'page' : undefined"
        class="relative grid h-10 w-10 place-items-center rounded-full text-main-50 transition-colors duration-200 hover:bg-main-50/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300 motion-reduce:transition-none"
        :class="isCurrent ? 'bg-acent-300/20 ring-1 ring-inset ring-acent-300/50' : ''">
        <UIcon :name="cartNav.icon" class="h-5 w-5" aria-hidden="true" />
        <ClientOnly>
            <span v-if="count" class="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-acent-600 px-1 text-xs font-bold text-main-50" aria-hidden="true">
                {{ count > 99 ? '99+' : count }}
            </span>
        </ClientOnly>
    </NuxtLink>
</template>

<script setup lang="ts">
const { count } = useCart()
const { cartNav, isActive } = useSiteNav()
const isCurrent = computed(() => isActive(cartNav.to))
</script>
