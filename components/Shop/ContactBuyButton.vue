<template>
    <div>
        <UButton block color="primary" variant="outline" icon="i-heroicons-chat-bubble-left-right" label="聯絡賣家詢問" @click="isOpen = true" />
        <ShopContactSellerModal
            v-model="isOpen"
            title="聯絡賣家詢問"
            intro="對商品有疑問，或想先跟賣家確認再下單，請複製下方訊息，透過以下方式傳給賣家。"
            :build-message="(info, url) => buildListingBuyMessage(listing, url, info.buyMessage)"
        />
    </div>
</template>

<script setup lang="ts">
import type { PublicListingSummary } from "~/types/shop"

// 商品頁的次要按鈕（主按鈕為加入購物車）：開啟聯絡賣家彈窗並帶入商品資料的聯絡訊息，下單前想先詢問時使用
defineProps<{
    listing: PublicListingSummary
}>()
const isOpen = ref(false)
</script>
