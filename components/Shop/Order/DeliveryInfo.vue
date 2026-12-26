<template>
    <dl class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <InfoItem label="收件人" :value="masked ? maskName(order.receiverName) : order.receiverName" />
        <InfoItem label="手機" :value="masked ? maskPhone(order.receiverPhone) : order.receiverPhone" />
        <InfoItem label="取貨方式" :value="getShippingLabel(order.shippingMethod)" />
        <template v-if="isMyshipShipping(order.shippingMethod)">
            <InfoItem label="取件門市" value="買家於賣貨便下單時選擇" />
            <InfoItem v-if="order.myshipUrl" label="賣貨便賣場" class="sm:col-span-full">
                <a :href="order.myshipUrl" target="_blank" rel="noopener noreferrer" class="break-all text-main-300 underline hover:text-main-200">{{ order.myshipUrl }}</a>
            </InfoItem>
        </template>
        <InfoItem v-else-if="isCvsShipping(order.shippingMethod)" label="取件門市" :value="`${order.cvsStoreName}（店號 ${order.cvsStoreId}）`" />
        <template v-else>
            <InfoItem label="希望的面交區域／時段" :value="order.meetupNote" />
            <InfoItem v-if="order.meetupDate" label="約定的面交時間" :value="formatOrderTime(order.meetupDate)" />
            <InfoItem v-if="order.meetupPlace" label="約定的面交地點">
                {{ order.meetupPlace }}
                <a :href="getMapSearchUrl(order.meetupPlace)" target="_blank" rel="noopener noreferrer" class="ml-1 inline-flex items-center gap-0.5 text-main-300 underline hover:text-main-200">
                    <UIcon name="i-heroicons-map-pin" />開啟地圖
                </a>
            </InfoItem>
        </template>
        <InfoItem v-if="order.trackingNo" label="寄件單號" :value="order.trackingNo" />
        <InfoItem v-if="order.note" label="買家備註" :value="order.note" class="sm:col-span-full" />
    </dl>
</template>

<script setup lang="ts">
import { SHOP_RULES, ShippingMethod } from "~/data/shop"
import { getMapSearchUrl, isMyshipShipping } from "~/utils/order"
import type { Order } from "~/types/order"

// 訂單的收件與取貨資訊（買家訂單頁、站長訂單管理共用）；masked 時姓名與手機只顯示部分（站長列表用）
defineProps<{
    order: Pick<Order, 'receiverName' | 'receiverPhone' | 'shippingMethod' | 'cvsStoreId' | 'cvsStoreName' | 'meetupNote' | 'meetupDate' | 'meetupPlace' | 'trackingNo' | 'note'>
        & Partial<Pick<Order, 'myshipUrl'>>
    masked?: boolean
}>()

function getShippingLabel(method: ShippingMethod) {
    if (method === ShippingMethod.面交) return `面交（${SHOP_RULES.meetupCity}）`
    if (isMyshipShipping(method)) return '7-11 賣貨便'
    return `${method} 超商取貨`
}
</script>
