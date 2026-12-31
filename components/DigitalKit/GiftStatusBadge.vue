<template>
    <!-- 禮物狀態標籤：收禮者的我的禮物與站長的送禮紀錄共用 -->
    <span class="rounded px-2 py-0.5 text-xs font-bold" :class="STATUS_CLASSES[status]">{{ KIT_GIFT_STATUS_LABELS[status] }}</span>
</template>

<script setup lang="ts">
import { KIT_GIFT_STATUS_LABELS, getKitGiftStatus, type KitGiftStatus } from '~/utils/digitalKit'

const props = defineProps<{ gift: { openedAt: string | null, completedAt: string | null } }>()
const STATUS_CLASSES: Record<KitGiftStatus, string> = {
    completed: 'bg-olive-500 text-white',
    building: 'bg-main-600 text-white',
    unopened: 'bg-ochre-400 text-earth-950',
}
const status = computed(() => getKitGiftStatus(props.gift))
</script>
