<template>
    <main class="mx-auto max-w-4xl">
        <NuxtLink to="/shop" class="mb-3 inline-flex items-center gap-1 text-sm text-steel-300 hover:text-steel-100">
            <UIcon name="i-heroicons-arrow-left" /> 繼續逛商品
        </NuxtLink>
        <SectionTitle title="購物車" icon="i-heroicons-shopping-cart" />
        <ShopCartAdjustedNotice v-if="!checking" v-model="adjustedNotices" class="mt-4" />
        <CouponPromotionList v-if="lines.length" class="mt-4" title="結帳可用的優惠" />
        <!-- 購物車存在瀏覽器，讀回並核對最新商品資料前顯示載入中 -->
        <div v-if="!ready || checking" class="py-16 text-center text-steel-300">載入中…</div>
        <div v-else-if="!lines.length" class="py-16 text-center text-steel-300">
            <p class="mb-4">{{ allUnavailable ? '購物車裡的商品目前都無法購買，看看其他商品吧。' : '購物車是空的。' }}</p>
            <UButton to="/shop" color="primary" label="去逛逛商品" />
        </div>
        <div v-else class="mt-4 grid grid-cols-1 items-start gap-6 md:grid-cols-[1fr_18rem]">
            <PanelCard class="min-w-0">
                <ul class="divide-y divide-steel-500/30">
                    <li v-for="line in lines" :key="line.listing.id" class="flex items-center gap-3 py-3">
                        <NuxtLink :to="`/shop/${line.listing.id}`" class="relative h-20 w-20 shrink-0 overflow-hidden rounded-md bg-olive-950">
                            <ModelCoverImage :model="line.listing.model" :src="getListingImages(line.listing)[0]" :finish-fallback="false" :alt="getListingTitle(line.listing)" sizes="80px" />
                        </NuxtLink>
                        <div class="min-w-0 flex-1 space-y-1">
                            <NuxtLink :to="`/shop/${line.listing.id}`" class="hover:underline">
                                <TruncateText :text="getListingTitle(line.listing)" class="text-sm font-bold text-steel-50" />
                            </NuxtLink>
                            <p class="text-sm text-steel-200">NT$ {{ line.listing.price.toLocaleString('en-US') }}</p>
                            <p v-if="line.listing.meetupOnly" class="text-xs text-earth-200">僅限面交（{{ SHOP_RULES.meetupCity }}）</p>
                            <div class="flex items-center gap-2">
                                <MySelect :model-value="line.quantity" :options="quantityOptions(line.available)" size="xs" class="w-24" :aria-label="`${getListingTitle(line.listing)}的數量`"
                                    @update:model-value="(value: number) => setQuantity(line.listing.id, value)" />
                                <UButton size="xs" color="gray" variant="ghost" class="text-steel-200 hover:bg-steel-700/50 hover:text-steel-50 dark:text-steel-200 dark:hover:bg-steel-700/50" icon="i-heroicons-trash" label="移除" @click="remove(line.listing.id)" />
                            </div>
                        </div>
                        <p class="shrink-0 text-sm font-bold text-steel-50">NT$ {{ (line.listing.price * line.quantity).toLocaleString('en-US') }}</p>
                    </li>
                </ul>
            </PanelCard>
            <PanelCard class="space-y-3">
                <div class="flex justify-between text-sm"><span class="text-steel-300">商品總額</span><span class="font-bold text-steel-50">NT$ {{ itemsTotal.toLocaleString('en-US') }}</span></div>
                <p class="text-xs text-steel-300">運費於結帳時依取貨方式計算：面交免運；交貨便／店到店依商品總額{{ minCvsFeeText }}、7-11 賣貨便每筆固定{{ myshipFeeText }}，整筆訂單收一次。</p>
                <p v-if="hasMeetupOnly" class="text-xs text-earth-200">購物車有僅限面交的商品，整筆訂單只能選面交（{{ SHOP_RULES.meetupCity }}）。</p>
                <UButton block size="lg" color="primary" icon="i-heroicons-credit-card" :label="user ? '前往結帳' : '登入後結帳'" :to="user ? '/shop/checkout' : getLoginRoute('/shop/checkout')" />
                <p class="text-xs text-steel-300">{{ hasMeetupOnly ? '以銀行轉帳付款' : '以銀行轉帳付款，或選 7-11 賣貨便在賣貨便線上付款' }}，賣家確認收款後才出貨或面交。</p>
            </PanelCard>
        </div>
    </main>
</template>

<script setup lang="ts">
import useShopAPI from "~/composables/api/useShopAPI"
import { SHOP_RULES, ShippingMethod } from "~/data/shop"
import { MAX_ITEM_QUANTITY } from "~/utils/order"

const { user } = useUser()
const { loaded, setQuantity, remove } = useCart()
const { useListings, useShippingFeeTable } = useShopAPI()
//公開商品列表（與商店頁共用同一份資料）：只含上架中且還有剩餘數量的商品，購物車裡不在列表的就是買不到了
const { data: listings, status } = useListings()

const ready = computed(() => loaded.value && status.value !== 'pending' && status.value !== 'idle')
//買不到或數量超過剩餘數量的商品：從購物車移除或調降，並在上方提示是哪一件
const { reconciled, notices: adjustedNotices, allUnavailable, checking } = useCartReconcile(
    computed(() => listings.value ?? []),
    computed(() => ready.value && status.value !== 'error'),
)
const lines = computed(() => reconciled.value.lines)
const itemsTotal = computed(() => lines.value.reduce((sum, line) => sum + line.listing.price * line.quantity, 0))
const hasMeetupOnly = computed(() => lines.value.some(line => line.listing.meetupOnly))
const { data: feeTable } = useShippingFeeTable()
//運費表載入失敗時只說依級距計算，不顯示起始金額
const minCvsFeeText = computed(() => feeTable.value ? ` NT$ ${getMinCvsShippingFee(feeTable.value)} 起` : "級距")
const myshipFeeText = computed(() => feeTable.value ? ` NT$ ${feeTable.value[ShippingMethod.賣貨便]}` : "")

function quantityOptions(available: number) {
    return Array.from({ length: Math.min(available, MAX_ITEM_QUANTITY) }, (_, index) => ({ label: `${index + 1} 件`, value: index + 1 }))
}

usePageSeo(() => ({ title: '購物車' }))
</script>
