<template>
    <!-- 「買就送數位模型」提示：商品頁說明活動、購物車與結帳頁提醒這筆訂單會送什麼 -->
    <section v-if="promotions.length" class="space-y-1.5 rounded-xl bg-ochre-950/40 p-3 ring-1 ring-ochre-700/60" aria-label="買就送數位模型">
        <h2 class="flex items-center gap-1.5 text-sm font-black text-ochre-200">
            <UIcon name="i-heroicons-gift" class="h-5 w-5" aria-hidden="true" />{{ context === 'listing' ? '買就送數位模型' : '這筆訂單會送數位模型' }}
        </h2>
        <ul class="space-y-2 text-sm text-steel-100">
            <li v-for="promotion in promotions" :key="promotion.id" class="flex items-start gap-3">
                <DigitalKitBoxArt :slug="promotion.kitSlug" :title="promotion.kitTitle" decorative class="w-20 shrink-0 rounded" />
                <span class="min-w-0">
                    <template v-if="context === 'listing'">
                        「{{ promotion.title }}」：{{ formatAddOnEndDate(promotion.endsAt) }} 前下單，賣家確認收款後送你數位組裝模型「{{ promotion.kitTitle }}」。
                    </template>
                    <template v-else>
                        符合「{{ promotion.title }}」：賣家確認收款後送你數位組裝模型「{{ promotion.kitTitle }}」。
                    </template>
                    <span class="mt-0.5 block text-xs font-bold text-ochre-200">{{ describeKitCampaignQuantity(promotion) }}<template v-if="promotion.limited">，數量有限、送完為止</template></span>
                </span>
            </li>
        </ul>
        <p class="text-xs text-steel-300">送出後到「我的禮物」拆開組裝；取消或逾期未付款的訂單不送。</p>
    </section>
</template>

<script setup lang="ts">
import type { KitPromotion } from '~/types/digitalKit'
import { formatAddOnEndDate } from '~/utils/addOn'
import { describeKitCampaignQuantity } from '~/utils/kitCampaign'

defineProps<{ promotions: KitPromotion[], context: 'listing' | 'cart' }>()
</script>
