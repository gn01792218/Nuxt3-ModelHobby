<template>
    <main class="mx-auto max-w-4xl">
        <NuxtLink to="/shop" class="mb-3 inline-flex items-center gap-1 text-sm text-steel-300 hover:text-steel-100">
            <UIcon name="i-heroicons-arrow-left" /> 繼續逛商品
        </NuxtLink>
        <SectionTitle title="購物車" icon="i-heroicons-shopping-cart" />
        <CouponPromotionList v-if="lines.length" class="mt-4" title="結帳可用的優惠" />
        <!-- 購物車存在瀏覽器，讀回並核對最新商品資料前顯示載入中 -->
        <div v-if="!ready" class="py-16 text-center text-steel-300">載入中…</div>
        <div v-else-if="!lines.length" class="py-16 text-center text-steel-300">
            <p class="mb-4">購物車是空的。</p>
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
                <p class="text-xs text-steel-300">運費於結帳時依取貨方式計算：面交免運；超商依商品總額 NT$ {{ minCvsFee }} 起，整筆訂單收一次。</p>
                <p v-if="hasMeetupOnly" class="text-xs text-earth-200">購物車有僅限面交的商品，整筆訂單只能選面交（{{ SHOP_RULES.meetupCity }}）。</p>
                <UButton block size="lg" color="primary" icon="i-heroicons-credit-card" :label="user ? '前往結帳' : '登入後結帳'" :to="user ? '/shop/checkout' : getLoginRoute('/shop/checkout')" />
                <p class="text-xs text-steel-300">一律以銀行轉帳付款，賣家確認入帳後才出貨或面交。</p>
            </PanelCard>
        </div>
        <UAlert v-if="adjustedNotice" class="mt-4" color="amber" variant="subtle" icon="i-heroicons-exclamation-triangle" :description="adjustedNotice"
            :close-button="{ icon: 'i-heroicons-x-mark-20-solid', color: 'gray', variant: 'link' }" @close="adjustedNotice = ''" />
    </main>
</template>

<script setup lang="ts">
import useShopAPI from "~/composables/api/useShopAPI"
import { SHIPPING_FEE_TABLE, SHOP_RULES } from "~/data/shop"
import { reconcileCart } from "~/utils/cart"
import { MAX_ITEM_QUANTITY } from "~/utils/order"

const { user } = useUser()
const { cart, loaded, setQuantity, remove, replace } = useCart()
const { useListings } = useShopAPI()
//公開商品列表（與商店頁共用同一份資料）：只含上架中且還有剩餘數量的商品，購物車裡不在列表的就是買不到了
const { data: listings, status } = useListings()

const ready = computed(() => loaded.value && status.value !== 'pending' && status.value !== 'idle')
const reconciled = computed(() => reconcileCart(cart.value, listings.value ?? []))
const lines = computed(() => reconciled.value.lines)
const itemsTotal = computed(() => lines.value.reduce((sum, line) => sum + line.listing.price * line.quantity, 0))
const hasMeetupOnly = computed(() => lines.value.some(line => line.listing.meetupOnly))
const minCvsFee = Math.min(...Object.values(SHIPPING_FEE_TABLE).map(tiers => tiers[0].fee))

//買不到或數量超過剩餘數量的商品：從購物車移除或調降，並提示一次
const adjustedNotice = ref('')
watch(ready, (isReady) => {
    if (!isReady || status.value === 'error') return
    const { removed } = reconciled.value
    const capped = lines.value.filter(line => line.capped).length
    if (!removed.length && !capped) return
    replace(reconciled.value.cart)
    adjustedNotice.value = [
        removed.length ? `${removed.length} 件商品已售完或下架，已從購物車移除` : '',
        capped ? `${capped} 件商品剩餘數量不足，已調整為可購買的數量` : '',
    ].filter(Boolean).join('；')
}, { immediate: true })

function quantityOptions(available: number) {
    return Array.from({ length: Math.min(available, MAX_ITEM_QUANTITY) }, (_, index) => ({ label: `${index + 1} 件`, value: index + 1 }))
}

usePageSeo(() => ({ title: '購物車' }))
</script>
