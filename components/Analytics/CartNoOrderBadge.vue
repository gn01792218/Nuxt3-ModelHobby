<template>
    <UBadge v-if="hasCartWithoutOrder(stat)" color="ochre" variant="soft" size="xs">加了購物車沒下單</UBadge>
</template>

<script setup lang="ts">
import { hasCartWithoutOrder } from '~/utils/pageView'

// 「有人加入購物車、卻沒有任何訂單」的提示標籤（統計頁的商品轉換與賣場管理商品卡片共用），不符合時不顯示
defineProps<{
    stat: { carts?: number, orders?: number }
}>()
</script>
