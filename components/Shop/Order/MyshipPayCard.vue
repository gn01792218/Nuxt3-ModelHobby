<template>
    <div class="rounded-xl bg-main-950/60 p-4 ring-1 ring-main-400/40">
        <p class="mb-3 font-bold text-steel-50">賣貨便付款</p>
        <template v-if="url">
            <p class="text-sm text-steel-200">應付金額：<span class="font-bold text-steel-50">NT$ {{ amount.toLocaleString('en-US') }}</span></p>
            <div class="mt-3 flex flex-wrap gap-2">
                <UButton color="primary" icon="i-heroicons-arrow-top-right-on-square" label="前往賣貨便下單付款" :to="url" target="_blank" rel="noopener noreferrer" external />
                <UButton color="gray" variant="ghost" class="text-steel-200 hover:bg-steel-700/50 hover:text-steel-50 dark:text-steel-200 dark:hover:bg-steel-700/50" icon="i-heroicons-clipboard-document" label="複製連結" @click="copyText(url)" />
            </div>
            <p v-if="deadline" class="mt-3 text-sm text-acent-300">請於 {{ formatOrderTime(deadline) }} 前在賣貨便完成付款，逾期未付款賣家可能取消訂單。</p>
            <ul class="mt-2 list-disc space-y-1 pl-5 text-xs text-steel-300">
                <li>付款方式請選線上付款（信用卡等），不接受取貨付款；賣家確認付款後才會出貨。</li>
                <li>取件門市在賣貨便下單時選擇。</li>
                <li>賣場連結一定是 https://{{ MYSHIP_HOST }}/ 開頭，收到其他網址的「付款連結」請勿點擊並聯絡賣家。</li>
            </ul>
        </template>
        <template v-else>
            <p class="text-sm text-steel-200">賣家正在為您開立賣貨便賣場，開好後會寄信通知，連結也會顯示在這裡。</p>
            <p v-if="deadline" class="mt-2 text-xs text-steel-300">賣家若未在 {{ formatOrderTime(deadline) }} 前開立賣場，訂單會自動取消並釋出商品，您不需要付任何款項。</p>
        </template>
    </div>
</template>

<script setup lang="ts">
import { MYSHIP_HOST } from "~/data/shop"

// 賣貨便訂單待付款時的付款說明（只在下單者本人的訂單頁顯示）：賣場連結（可複製，方便貼到 7-11 App 或其他瀏覽器）、應付金額、期限與只接受線上付款的提醒
// deadline：還沒有連結時是賣家開賣場的期限，有連結後是付款期限
defineProps<{
    url: string | null
    amount: number
    deadline: string | null
}>()
const { copyText } = useCopyText()
</script>
