<template>
    <span class="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset" :class="STATUS_CLASSES[status]">
        {{ getStatusLabel(status) }}<template v-if="amount !== undefined"> ×{{ amount }}</template>
    </span>
</template>

<script setup lang="ts">
import { ModelStatus } from '~/types/model'
import { getStatusLabel } from '~/utils/modelStatus'

// 購買紀錄狀態標籤，amount 有傳時接上件數；底色都是深色、文字用淺色階，對比 4.5:1 以上
defineProps<{
    status: ModelStatus
    amount?: number
}>()

const STATUS_CLASSES: Record<ModelStatus, string> = {
    [ModelStatus.未入庫]: 'bg-steel-800 text-steel-100 ring-steel-500',
    [ModelStatus.未組裝]: 'bg-main-900 text-main-100 ring-main-500',
    [ModelStatus.已組裝]: 'bg-earth-800 text-earth-100 ring-earth-500',
    [ModelStatus.完成品]: 'bg-olive-800 text-olive-100 ring-olive-500',
    [ModelStatus.已賣出]: 'bg-acent-900 text-acent-100 ring-acent-500',
}
</script>
