<template>
    <div class="space-y-4">
        <section v-for="group in groups" :key="group.offer.id" class="space-y-2">
            <div>
                <h3 class="font-bold" :class="tone.title">{{ group.offer.title }}</h3>
                <p v-if="group.offer.description" class="whitespace-pre-line text-xs" :class="tone.muted">{{ group.offer.description }}</p>
                <ul class="mt-1 list-disc space-y-0.5 pl-4 text-xs" :class="tone.muted">
                    <li v-for="condition in group.conditions" :key="condition">{{ condition }}</li>
                </ul>
            </div>
            <ul class="space-y-2">
                <li v-for="{ item, listing } in group.items" :key="listing.id" class="flex items-center gap-3 rounded-lg p-2 ring-1" :class="tone.card">
                    <NuxtLink :to="`/shop/${listing.id}`" class="relative h-16 w-16 shrink-0 overflow-hidden rounded-md bg-olive-950" @click="emit('navigate')">
                        <ModelCoverImage :model="listing.model" :src="getListingImages(listing)[0]" :finish-fallback="false" :alt="getListingTitle(listing)" sizes="64px" />
                    </NuxtLink>
                    <div class="min-w-0 flex-1">
                        <NuxtLink :to="`/shop/${listing.id}`" class="hover:underline" @click="emit('navigate')">
                            <TruncateText :text="getListingTitle(listing)" class="text-sm font-bold" :class="tone.title" />
                        </NuxtLink>
                        <p class="flex flex-wrap items-baseline gap-x-2">
                            <span class="font-mono text-base font-black" :class="tone.price">加購價 NT$ {{ item.price.toLocaleString('en-US') }}</span>
                            <span class="text-xs line-through" :class="tone.muted">NT$ {{ listing.price.toLocaleString('en-US') }}</span>
                            <span class="rounded-sm bg-acent-700 px-1.5 py-0.5 text-xs font-bold text-acent-50">省 NT$ {{ (listing.price - item.price).toLocaleString('en-US') }}</span>
                        </p>
                        <p class="text-xs" :class="tone.muted">每件活動商品可加購 {{ item.limitPerMain }} 件</p>
                    </div>
                    <UButton size="sm" color="primary" class="shrink-0" :icon="isFull(listing) ? 'i-heroicons-check' : 'i-heroicons-plus'"
                        :label="isFull(listing) ? '已加入' : inCart(listing) ? '再加 1 件' : '一起買'" :disabled="isFull(listing)" @click="addTogether(listing)" />
                </li>
            </ul>
        </section>
    </div>
</template>

<script setup lang="ts">
import type { PublicListing } from "~/types/shop"
import type { AddOnGroup } from "~/composables/useAddOnGroups"
import { MAX_ITEM_QUANTITY } from "~/utils/order"

// 加購品清單（商品頁加購區、加入購物車後的加購彈窗共用）：活動名稱、條件、加購品的加購價／原價／省多少
// 「一起買」：活動商品還不在購物車時一併加入 1 件，再加入 1 件加購品；tone 決定文字顏色（頁面固定深色底，彈窗跟著淺色/深色模式）
const props = withDefaults(defineProps<{
    mainListing: PublicListing
    groups: AddOnGroup[]
    tone?: 'page' | 'modal'
}>(), { tone: 'page' })
const emit = defineEmits<{ navigate: [] }>()

const TONES = {
    page: { title: 'text-steel-50', muted: 'text-steel-300', price: 'text-acent-300', card: 'bg-steel-900/60 ring-steel-500/30' },
    modal: {
        title: 'text-steel-800 dark:text-steel-50',
        muted: 'text-steel-600 dark:text-steel-300',
        price: 'text-acent-700 dark:text-acent-300',
        card: 'bg-steel-50 ring-steel-200 dark:bg-steel-900 dark:ring-steel-700',
    },
}
const tone = computed(() => TONES[props.tone])

const { add, getQuantity, loaded } = useCart()
const { sendToast } = useMyToast()
//購物車在瀏覽器載入後才有內容，SSR 時一律當作 0
const inCart = (listing: PublicListing) => loaded.value ? getQuantity(listing.id) : 0
const isFull = (listing: PublicListing) => inCart(listing) >= Math.min(getListingAvailable(listing), MAX_ITEM_QUANTITY)

function addTogether(listing: PublicListing) {
    if (loaded.value && !getQuantity(props.mainListing.id)) {
        const main = add(props.mainListing, 1)
        if (main.full) return notifyFull()
    }
    const result = add(listing, 1)
    if (result.full) return notifyFull()
    sendToast({ id: 'cart-added', title: '已加入購物車', description: `「${getListingTitle(listing)}」結帳時自動以加購價計算`, color: 'green', icon: 'i-heroicons-shopping-cart' })
}
function notifyFull() {
    sendToast({ title: '購物車已滿', description: '購物車最多放 20 種商品，請先結帳或移除部分商品', color: 'ochre', icon: 'i-heroicons-exclamation-triangle' })
}
</script>
