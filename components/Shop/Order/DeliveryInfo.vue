<template>
    <!-- 數位套件：沒有收件人與取貨，派發到下單帳號；列出同意不可退款的時間 -->
    <dl v-if="isDigitalOrder(order)" class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <InfoItem label="取得方式" :value="getShippingMethodLabel(order.shippingMethod)" />
        <InfoItem v-if="order.noRefundAgreedAt" label="同意不可退款" :value="`${formatOrderTime(order.noRefundAgreedAt)} 勾選「${KIT_NO_REFUND_CONSENT}」`" />
        <InfoItem v-if="order.note" label="買家備註" :value="order.note" class="sm:col-span-full" />
    </dl>
    <dl v-else class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <InfoItem label="收件人" :value="masked ? maskName(order.receiverName) : order.receiverName" />
        <InfoItem label="手機" :value="masked ? maskPhone(order.receiverPhone) : order.receiverPhone" />
        <InfoItem label="取貨方式" :value="getShippingMethodLabel(order.shippingMethod)" />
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
        <InfoItem v-if="order.trackingNo" label="寄件單號">
            <span class="font-mono">{{ order.trackingNo }}</span>
            <span class="mt-1 flex flex-wrap items-center gap-2">
                <UButton size="xs" color="gray" icon="i-heroicons-clipboard-document" label="複製" :aria-label="`複製寄件單號 ${order.trackingNo}`" @click="copyText(order.trackingNo, order.trackingNo)" />
                <a v-if="trackingLink" :href="trackingLink.url" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-0.5 text-main-300 underline hover:text-main-200">
                    <UIcon name="i-heroicons-magnifying-glass" />{{ trackingLink.label }}
                </a>
            </span>
        </InfoItem>
        <InfoItem v-if="isMyshipShipping(order.shippingMethod) && order.shippedAt" label="配送進度" value="請到賣貨便的訂單查詢，到店時賣貨便也會通知您" />
        <InfoItem v-if="order.note" label="買家備註" :value="order.note" class="sm:col-span-full" />
    </dl>
</template>

<script setup lang="ts">
import { getMapSearchUrl, getShippingMethodLabel, isCvsShipping, isDigitalOrder, isMyshipShipping } from "~/utils/order"
import { KIT_NO_REFUND_CONSENT } from "~/utils/kitShop"
import { CVS_TRACKING_LINKS, type CvsShippingMethod } from "~/data/shop"
import type { Order } from "~/types/order"

// 訂單的收件與取貨資訊（買家訂單頁、站長訂單管理共用）；masked 時姓名與手機只顯示部分（站長列表用）
// 交貨便／店到店的寄件單號附複製按鈕與官方貨態查詢頁連結；賣貨便提示到賣貨便查詢
const props = defineProps<{
    order: Pick<Order, 'receiverName' | 'receiverPhone' | 'shippingMethod' | 'cvsStoreId' | 'cvsStoreName' | 'meetupNote' | 'meetupDate' | 'meetupPlace' | 'trackingNo' | 'note'>
        & Partial<Pick<Order, 'myshipUrl' | 'shippedAt' | 'noRefundAgreedAt'>>
    masked?: boolean
}>()
const { copyText } = useCopyText()
const trackingLink = computed(() => isCvsShipping(props.order.shippingMethod) ? CVS_TRACKING_LINKS[props.order.shippingMethod as CvsShippingMethod] : null)
</script>
