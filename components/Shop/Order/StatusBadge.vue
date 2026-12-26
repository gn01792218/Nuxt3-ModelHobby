<template>
    <UBadge :color="getOrderStatusBadgeColor(status)" variant="subtle" :label="getOrderStatusLabel(status)" />
</template>

<script setup lang="ts">
import type { OrderStatus } from "~/types/order"

// 訂單狀態標籤：顏色一律用 getOrderStatusBadgeColor
defineProps<{ status: OrderStatus }>()
</script>
