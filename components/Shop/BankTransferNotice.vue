<template>
    <div>
        <p class="text-sm text-steel-300">
            購物車開放前，買家可使用<button type="button" class="mx-0.5 font-bold text-main-300 underline underline-offset-2 hover:text-main-200" @click="isOpen = true">轉帳匯款</button>方式購買
        </p>
        <ShopContactSellerModal
            v-model="isOpen"
            title="轉帳匯款購買"
            intro="請透過以下方式聯絡賣家，告知想購買的商品與取貨方式，賣家確認後會私下提供匯款帳號。"
        />
    </div>
</template>

<script setup lang="ts">
// 商品頁購物車按鈕下方的轉帳匯款提示：點擊開啟聯絡賣家彈窗；匯款帳號由賣家私下提供
const isOpen = ref(false)
</script>
