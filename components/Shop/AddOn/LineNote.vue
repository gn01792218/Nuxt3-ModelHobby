<template>
    <p v-if="addOnQuantity > 0" class="text-xs text-olive-200">
        <span class="mr-1 rounded-sm bg-acent-700 px-1.5 py-0.5 font-bold text-acent-50">加購價</span>
        {{ addOnQuantity }} 件<template v-if="addOnTitle">（{{ addOnTitle }}）</template>，省 NT$ {{ addOnDiscount.toLocaleString('en-US') }}<template v-if="quantity > addOnQuantity">；其餘 {{ quantity - addOnQuantity }} 件以原價計算</template>
    </p>
</template>

<script setup lang="ts">
// 一列商品的加購說明（購物車、結帳頁、訂單明細共用）：幾件用加購價、套用哪個活動、省多少，超過可加購件數的照原價
defineProps<{
    quantity: number
    addOnQuantity: number
    addOnDiscount: number
    addOnTitle?: string | null
}>()
</script>
