<template>
    <div class="space-y-2">
        <UButton block size="lg" color="primary" icon="i-heroicons-chat-bubble-left-right" label="聯絡購買" @click="isOpen = true" />
        <p class="text-center text-sm text-steel-300">聯絡賣家確認商品與取貨方式後，以轉帳匯款付款</p>
        <ShopContactSellerModal
            v-model="isOpen"
            title="聯絡購買"
            intro="請複製下方訊息，透過以下方式傳給賣家，賣家確認後會私下提供匯款帳號。"
            :build-message="(info, url) => buildListingBuyMessage(listing, url, info.buyMessage)"
        />
    </div>
</template>

<script setup lang="ts">
import type { PublicListing } from "~/types/shop"

// 商品頁的購買主按鈕：點擊開啟聯絡賣家彈窗並帶入聯絡購買訊息，買家聯絡後由賣家私下提供匯款帳號
defineProps<{
    listing: PublicListing
}>()
const isOpen = ref(false)
</script>
