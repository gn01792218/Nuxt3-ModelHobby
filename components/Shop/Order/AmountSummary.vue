<template>
    <dl class="space-y-1 text-sm">
        <div class="flex justify-between"><dt class="text-steel-300">商品總額</dt><dd class="text-steel-50">NT$ {{ itemsTotal.toLocaleString('en-US') }}</dd></div>
        <p v-if="addOnSaving" class="text-right text-xs text-olive-200">已含加購優惠，共省 NT$ {{ addOnSaving.toLocaleString('en-US') }}</p>
        <div v-if="!isDigitalOrder({ shippingMethod })" class="flex justify-between">
            <dt class="text-steel-300">運費（{{ shippingMethod }}）</dt>
            <dd class="text-steel-50">{{ shippingFee ? `NT$ ${shippingFee.toLocaleString('en-US')}` : '免運' }}</dd>
        </div>
        <div v-if="discount" class="flex justify-between gap-3">
            <dt class="text-steel-300">優惠折抵<span v-if="couponTitle">（{{ couponTitle }}）</span></dt>
            <dd class="shrink-0 text-olive-200">−NT$ {{ discount.toLocaleString('en-US') }}</dd>
        </div>
        <div v-if="coinUsed" class="flex justify-between gap-3">
            <dt class="text-steel-300">模幣折抵（<CoinAmount :amount="coinUsed" />）</dt>
            <dd class="shrink-0 text-olive-200">−NT$ {{ coinUsed.toLocaleString('en-US') }}</dd>
        </div>
        <div v-if="extraShippingFee" class="flex justify-between gap-3">
            <dt class="text-steel-300">追加運費<span v-if="extraFeeNote">（{{ extraFeeNote }}）</span></dt>
            <dd class="shrink-0 text-steel-50">NT$ {{ extraShippingFee.toLocaleString('en-US') }}</dd>
        </div>
        <div class="flex justify-between border-t border-steel-500/30 pt-2 text-base font-black">
            <dt class="text-steel-100">應付總額</dt>
            <dd class="text-acent-300">NT$ {{ total.toLocaleString('en-US') }}</dd>
        </div>
    </dl>
</template>

<script setup lang="ts">
import { isDigitalOrder } from "~/utils/order"
// 訂單金額明細（購物車、結帳頁、訂單頁、站長訂單管理共用，數位套件訂單沒有運費列）；商品總額已扣掉加購少收的金額，addOnSaving 只是說明省了多少
withDefaults(defineProps<{
    itemsTotal: number
    addOnSaving?: number
    shippingFee: number
    shippingMethod: string
    discount?: number //優惠折抵金額
    couponTitle?: string | null
    coinUsed?: number //模幣折抵金額（1 模幣 = 1 元）
    extraShippingFee?: number
    extraFeeNote?: string | null
    total: number
}>(), { addOnSaving: 0, discount: 0, couponTitle: null, coinUsed: 0, extraShippingFee: 0, extraFeeNote: null })
</script>
