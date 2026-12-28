<template>
    <div class="space-y-2">
        <div class="flex items-stretch gap-2">
            <!-- 只剩 1 件時不顯示數量選擇 -->
            <MySelect v-if="maxQuantity > 1" v-model="quantity" :options="quantityOptions" size="lg" class="w-24 shrink-0" aria-label="購買數量" />
            <UButton class="flex-1" block size="lg" color="primary" icon="i-heroicons-shopping-cart" :label="inCartFull ? '已達可購買數量' : '加入購物車'" :disabled="inCartFull" @click="addToCart" />
        </div>
        <p v-if="inCart" class="text-center text-sm text-steel-300">
            購物車已有 {{ inCart }} 件，<NuxtLink to="/shop/cart" class="text-main-300 underline">前往購物車結帳</NuxtLink>
        </p>
        <ShopAddOnCartAddedModal v-if="addOnGroups.length" v-model="showAddOn" :main-listing="listing" :groups="addOnGroups" :cart-quantity="addedQuantity" />
    </div>
</template>

<script setup lang="ts">
import type { PublicListing } from "~/types/shop"
import type { AddOnGroup } from "~/composables/useAddOnGroups"
import { MAX_ITEM_QUANTITY } from "~/utils/order"

// 商品頁的加入購物車：數量最多到剩餘可買數量（扣掉購物車裡已有的件數）
// 這個商品有加購活動（addOnGroups）時，加入後改跳加購彈窗，不跳一般的已加入提示
const props = withDefaults(defineProps<{
    listing: PublicListing
    addOnGroups?: AddOnGroup[]
}>(), { addOnGroups: () => [] })
const showAddOn = ref(false)
const addedQuantity = ref(0)

const { add, getQuantity, loaded } = useCart()
const { sendToast } = useMyToast()
const router = useRouter()

const available = computed(() => Math.min(getListingAvailable(props.listing), MAX_ITEM_QUANTITY))
//購物車在瀏覽器載入後才有內容，SSR 時一律當作 0，避免畫面前後不一致
const inCart = computed(() => loaded.value ? getQuantity(props.listing.id) : 0)
const maxQuantity = computed(() => Math.max(1, available.value - inCart.value))
const inCartFull = computed(() => inCart.value >= available.value)
const quantity = ref(1)
const quantityOptions = computed(() => Array.from({ length: Math.min(maxQuantity.value, MAX_ITEM_QUANTITY) }, (_, index) => ({ label: `${index + 1} 件`, value: index + 1 })))
watch(maxQuantity, (max) => { if (quantity.value > max) quantity.value = max })

function addToCart() {
    const result = add(props.listing, Number(quantity.value))
    if (result.full) {
        sendToast({ title: '購物車已滿', description: '購物車最多放 20 種商品，請先結帳或移除部分商品', color: 'ochre', icon: 'i-heroicons-exclamation-triangle' })
        return
    }
    if (props.addOnGroups.length) {
        addedQuantity.value = result.quantity
        showAddOn.value = true
        quantity.value = 1
        return
    }
    sendToast({
        id: 'cart-added',
        title: '已加入購物車',
        description: result.capped ? `剩餘數量有限，購物車內為 ${result.quantity} 件` : `購物車內共 ${result.quantity} 件`,
        color: 'green',
        icon: 'i-heroicons-shopping-cart',
        actions: [{ label: '前往購物車', click: () => router.push('/shop/cart') }],
    })
    quantity.value = 1
}
</script>
