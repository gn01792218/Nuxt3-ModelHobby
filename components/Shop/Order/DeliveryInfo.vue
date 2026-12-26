<template>
    <dl class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <InfoItem label="收件人" :value="masked ? maskName(order.receiverName) : order.receiverName" />
        <InfoItem label="手機" :value="masked ? maskPhone(order.receiverPhone) : order.receiverPhone" />
        <InfoItem label="取貨方式" :value="isCvsShipping(order.shippingMethod) ? `${order.shippingMethod} 超商取貨` : `面交（${SHOP_RULES.meetupCity}）`" />
        <InfoItem v-if="isCvsShipping(order.shippingMethod)" label="取件門市" :value="`${order.cvsStoreName}（店號 ${order.cvsStoreId}）`" />
        <template v-else>
            <InfoItem label="希望的面交區域／時段" :value="order.meetupNote" />
            <InfoItem v-if="order.meetupDate" label="約定的面交時間" :value="formatOrderTime(order.meetupDate)" />
        </template>
        <InfoItem v-if="order.trackingNo" label="寄件單號" :value="order.trackingNo" />
        <InfoItem v-if="order.note" label="買家備註" :value="order.note" class="sm:col-span-full" />
    </dl>
</template>

<script setup lang="ts">
import { SHOP_RULES } from "~/data/shop"
import type { Order } from "~/types/order"

// 訂單的收件與取貨資訊（買家訂單頁、站長訂單管理共用）；masked 時姓名與手機只顯示部分（站長列表用）
defineProps<{
    order: Pick<Order, 'receiverName' | 'receiverPhone' | 'shippingMethod' | 'cvsStoreId' | 'cvsStoreName' | 'meetupNote' | 'meetupDate' | 'trackingNo' | 'note'>
    masked?: boolean
}>()
</script>
