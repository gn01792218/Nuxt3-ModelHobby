<template>
    <div class="space-y-4">
        <section v-for="group in groups" :key="group.offer.id" class="space-y-2">
            <div>
                <h3 class="flex flex-wrap items-center gap-x-2 font-bold" :class="tone.title">
                    {{ group.offer.title }}
                    <span v-if="group.endingHint" class="text-xs font-bold" :class="tone.alert">{{ group.endingHint }}</span>
                </h3>
                <p v-if="group.offer.description" class="whitespace-pre-line text-xs" :class="tone.muted">{{ group.offer.description }}</p>
                <ul class="mt-1 list-disc space-y-0.5 pl-4 text-xs" :class="tone.muted">
                    <li v-for="condition in group.conditions" :key="condition">{{ condition }}</li>
                </ul>
            </div>
            <ShopAddOnUnlockProgress v-if="group.progress" v-bind="group.progress" :tone="props.tone" />
            <ul class="space-y-2">
                <li v-for="entry in group.items" :key="entry.listing.id">
                    <ShopAddOnItemRow :listing="entry.listing" :price="entry.item.price" :note="getNote(group, entry)" :tone="props.tone" @navigate="emit('navigate')">
                        <UButton size="sm" color="primary" class="shrink-0" :icon="isFull(entry.listing) ? 'i-heroicons-check' : 'i-heroicons-plus'"
                            :label="getButtonLabel(entry.listing)" :disabled="isFull(entry.listing)" @click="addTogether(group, entry.listing)" />
                    </ShopAddOnItemRow>
                </li>
            </ul>
        </section>
    </div>
</template>

<script setup lang="ts">
import type { PublicListingSummary } from "~/types/shop"
import type { AddOnGroup, AddOnGroupItem } from "~/composables/useAddOnGroups"
import { MAX_ITEM_QUANTITY } from "~/utils/order"
import { getAddOnTone, type AddOnTone } from "~/utils/addOnTone"

// 加購品清單（商品頁加購區、加入購物車後的加購彈窗、購物車與結帳頁的加購推薦共用）：活動名稱、條件、倒數、解鎖進度與各加購品
// 有 mainListing（商品頁、彈窗）時「一起買」會在活動商品還不在購物車時一併加入 1 件；購物車與結帳頁不傳，只加入加購品
const props = withDefaults(defineProps<{
    groups: AddOnGroup[]
    mainListing?: PublicListingSummary
    tone?: AddOnTone
}>(), { tone: 'page', mainListing: undefined })
const emit = defineEmits<{ navigate: [] }>()

const tone = computed(() => getAddOnTone(props.tone))

const { add, getQuantity, loaded } = useCart()
const { trackCartAdd } = useViewTracking()
const { sendToast } = useMyToast()
//購物車在瀏覽器載入後才有內容，SSR 時一律當作 0
const inCart = (listing: PublicListingSummary) => loaded.value ? getQuantity(listing.id) : 0
const isFull = (listing: PublicListingSummary) => inCart(listing) >= Math.min(getListingAvailable(listing), MAX_ITEM_QUANTITY)
function getButtonLabel(listing: PublicListingSummary) {
    if (isFull(listing)) return '已加入'
    if (inCart(listing)) return '再加 1 件'
    return props.mainListing ? '一起買' : '加購'
}
function getNote(group: AddOnGroup, entry: AddOnGroupItem) {
    if (entry.remaining === undefined) return `每件活動商品可加購 ${entry.item.limitPerMain} 件`
    return group.progress ? `解鎖後可用加購價買 ${entry.remaining} 件` : `還可用加購價再加 ${entry.remaining} 件`
}

function addTogether(group: AddOnGroup, listing: PublicListingSummary) {
    if (props.mainListing && loaded.value && !getQuantity(props.mainListing.id)) {
        const main = add(props.mainListing, 1)
        if (main.full) return notifyFull()
        trackCartAdd(props.mainListing.id)
    }
    const result = add(listing, 1)
    if (result.full) return notifyFull()
    trackCartAdd(listing.id)
    const description = group.progress
        ? `「${getListingTitle(listing)}」活動商品達最低金額後自動以加購價計算`
        : `「${getListingTitle(listing)}」結帳時自動以加購價計算`
    sendToast({ id: 'cart-added', title: '已加入購物車', description, color: 'green', icon: 'i-heroicons-shopping-cart' })
}
function notifyFull() {
    sendToast({ title: '購物車已滿', description: '購物車最多放 20 種商品，請先結帳或移除部分商品', color: 'ochre', icon: 'i-heroicons-exclamation-triangle' })
}
</script>
