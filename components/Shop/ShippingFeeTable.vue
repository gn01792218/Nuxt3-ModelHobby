<template>
    <div class="overflow-x-auto">
        <table class="w-full min-w-[280px] text-sm">
            <thead>
                <tr class="border-b border-steel-500/40 text-left">
                    <th class="py-1 pr-2 font-bold">商品總額</th>
                    <th class="py-1 pr-2 font-bold">7-11 交貨便</th>
                    <th class="py-1 font-bold">全家店到店</th>
                </tr>
            </thead>
            <tbody>
                <tr v-for="row in rows" :key="row.label" class="border-b border-steel-500/20">
                    <td class="py-1 pr-2">{{ row.label }}</td>
                    <td class="py-1 pr-2 font-mono">{{ row.sevenEleven }} 元</td>
                    <td class="py-1 font-mono">{{ row.family }} 元</td>
                </tr>
            </tbody>
        </table>
        <p class="mt-1 text-xs">面交（限{{ SHOP_RULES.meetupCity }}）免運費；超商運費整筆訂單收一次。</p>
    </div>
</template>

<script setup lang="ts">
import { SHOP_RULES } from "~/data/shop"

// 運費表：商品頁、條款頁與結帳頁的條款彈窗共用；文字顏色沿用外層，深色頁面與淺色彈窗都看得清楚

const rows = getShippingFeeRows()
</script>
