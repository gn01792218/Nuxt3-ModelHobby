<template>
    <UModal v-model="isOpen" :ui="{ width: 'w-full sm:max-w-xl' }" aria-label="已加入購物車">
        <ModalLayout title="已加入購物車" :subtitle="subtitle" icon="i-heroicons-shopping-cart" @close="isOpen = false">
            <p class="text-sm font-bold text-acent-700 dark:text-acent-300">搭配這件商品，可用加購價帶走以下商品：</p>
            <ShopAddOnOfferList :main-listing="mainListing" :groups="groups" tone="modal" @navigate="isOpen = false" />
            <template #footer-start>
                <ShopAddOnRulesButton tone="modal" />
            </template>
            <template #footer>
                <UButton color="gray" variant="outline" label="繼續逛逛" @click="isOpen = false" />
                <UButton color="primary" icon="i-heroicons-shopping-cart" label="前往購物車" @click="goCart" />
            </template>
        </ModalLayout>
    </UModal>
</template>

<script setup lang="ts">
import type { PublicListingSummary } from "~/types/shop"
import type { AddOnGroup } from "~/composables/useAddOnGroups"

// 加入活動商品後的加購彈窗：買家購買意願最高的時候提示可用加購價帶走的商品，可直接一起加入購物車
const props = defineProps<{
    mainListing: PublicListingSummary
    groups: AddOnGroup[]
    cartQuantity: number //加入後購物車裡這件商品的數量
}>()
const isOpen = defineModel<boolean>({ default: false })
const router = useRouter()

const subtitle = computed(() => `「${getListingTitle(props.mainListing)}」購物車內共 ${props.cartQuantity} 件`)
function goCart() {
    isOpen.value = false
    router.push('/shop/cart')
}
</script>
