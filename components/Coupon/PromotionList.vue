<template>
    <section v-if="promotions?.length" :aria-label="title" class="space-y-2">
        <h2 class="flex items-center gap-1 text-sm font-bold text-steel-100">
            <UIcon name="i-heroicons-gift" class="h-5 w-5 text-acent-300" aria-hidden="true" />{{ title }}
        </h2>
        <ul class="grid grid-cols-1 gap-2 md:grid-cols-2">
            <li v-for="promotion in promotions" :key="promotion.id">
                <CouponSummaryCard :summary="promotion" :code="promotion.code">
                    <span v-if="!promotion.code" class="text-xs text-steel-200">結帳時符合條件自動列出</span>
                </CouponSummaryCard>
            </li>
        </ul>
    </section>
</template>

<script setup lang="ts">
import useCouponAPI from "~/composables/api/useCouponAPI"

// 商店、購物車的優惠宣傳：公開優惠碼（可複製）與自動套用活動；沒有活動或載入失敗就不顯示
withDefaults(defineProps<{ title?: string }>(), { title: '優惠活動' })
const { usePromotions } = useCouponAPI()
const { data: promotions } = usePromotions()
</script>
