<template>
    <div>
        <!-- 圓形按鈕，用跟售價同色系的粉紅；已達可購買數量時改成低調的軍綠底打勾 -->
        <button
            type="button"
            class="relative flex h-10 w-10 items-center justify-center rounded-full shadow-md shadow-black/40 ring-2 ring-olive-800 transition-[transform,background-color] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acent-300 motion-reduce:transition-none"
            :class="inCartFull ? 'cursor-default bg-olive-700 text-olive-100' : 'bg-acent-600 text-acent-50 hover:scale-110 hover:bg-acent-500 active:scale-95'"
            :disabled="inCartFull"
            :aria-label="inCartFull ? `「${title}」已達可購買數量` : `將「${title}」加入購物車${inCart ? `（購物車已有 ${inCart} 件）` : ''}`"
            :title="inCartFull ? '已達可購買數量' : '加入購物車'"
            @click="addToCart()"
        >
            <UIcon :name="inCartFull ? 'i-heroicons-check' : 'i-heroicons-shopping-cart'" class="h-5 w-5" aria-hidden="true" />
            <!-- 購物車裡已有的件數 -->
            <span v-if="inCart && !inCartFull" class="absolute -top-1 -right-1 min-w-5 rounded-full bg-ochre-300 px-1 text-center text-xs font-bold leading-5 text-earth-950 ring-2 ring-olive-800" aria-hidden="true">{{ inCart }}</span>
        </button>
        <ShopAddOnCartAddedModal v-if="addOnGroups.length" v-model="showAddOn" :main-listing="listing" :groups="addOnGroups" :cart-quantity="addedQuantity" />
    </div>
</template>

<script setup lang="ts">
import type { PublicListingSummary } from "~/types/shop"
import useShopAPI from "~/composables/api/useShopAPI"

// 商品卡片的「加入購物車」圖示按鈕：每按一次加 1 件，加入與提示邏輯跟商品頁共用 useAddToCart
// 這個商品有加購活動時跟商品頁一樣開加購彈窗；加購品要對上公開商品列表，沿用商品頁「更多商品」同一份列表（5 分鐘內抓過就不重抓）
// 已售完、面交暫停中的商品由卡片自己決定不顯示這顆按鈕
const props = defineProps<{ listing: PublicListingSummary }>()

const { useRelatedListings } = useShopAPI()
const { data: allListings } = useRelatedListings()
const listingRef = toRef(props, 'listing')
const { groups: addOnGroups } = useAddOnGroups(listingRef, allListings)
const { inCart, inCartFull, addToCart, showAddOn, addedQuantity } = useAddToCart(listingRef, addOnGroups)
const title = computed(() => getListingTitle(props.listing))
</script>
