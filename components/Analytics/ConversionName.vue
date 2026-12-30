<template>
    <div class="min-w-0">
        <NuxtLink :to="getListingStatsLink(row)" class="rounded hover:text-acent-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300">
            <TruncateText :text="row.name" />
        </NuxtLink>
        <div v-if="row.status !== ListingStatus.上架中 || hasCartWithoutOrder(row)" class="mt-0.5 flex flex-wrap gap-1">
            <UBadge v-if="row.status !== ListingStatus.上架中" :color="getListingStatusBadgeColor(row.status)" variant="soft" size="xs">{{ ListingStatus[row.status] }}</UBadge>
            <AnalyticsCartNoOrderBadge :stat="row" />
        </div>
    </div>
</template>

<script setup lang="ts">
import type { ListingConversion } from '~/composables/api/useAnalyticsAPI'
import { ListingStatus } from '~/types/shop'
import { getListingStatusBadgeColor } from '~/utils/shopListing'
import { getListingStatsLink, hasCartWithoutOrder } from '~/utils/pageView'

// 商品轉換表的商品名稱（上架中連到前台商品頁，其餘連到後台模型頁）＋非上架中的狀態與「加了購物車沒下單」標示；桌機表格與手機小卡共用
defineProps<{
    row: ListingConversion
}>()
</script>
