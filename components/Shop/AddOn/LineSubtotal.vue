<template>
    <p class="shrink-0 text-right text-sm font-bold text-steel-50">
        <span v-if="addOnDiscount" class="block text-xs font-normal text-steel-300 line-through">NT$ {{ (unitPrice * quantity).toLocaleString('en-US') }}</span>
        NT$ {{ getAddOnLineAmount({ unitPrice, quantity, addOnDiscount }).toLocaleString('en-US') }}
    </p>
</template>

<script setup lang="ts">
import { getAddOnLineAmount } from "~/utils/addOn"

// 一列商品的小計（購物車、結帳頁、訂單明細共用）：有加購價時劃掉原價小計，顯示扣掉加購少收金額後的實收小計
withDefaults(defineProps<{
    unitPrice: number
    quantity: number
    addOnDiscount?: number
}>(), { addOnDiscount: 0 })
</script>
