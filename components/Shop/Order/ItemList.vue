<template>
    <ul class="divide-y divide-steel-500/30">
        <li v-for="item in items" :key="item.id" class="flex items-center gap-3 py-3">
            <div class="relative h-16 w-16 shrink-0 overflow-hidden rounded-md bg-olive-950">
                <NuxtImg :src="imageUrl(item) || '/imagePlaceHolder.jpg'" :alt="item.title" sizes="64px" format="webp" class="absolute inset-0 h-full w-full object-cover" :class="{ 'opacity-50': !imageUrl(item) }" />
            </div>
            <div class="min-w-0 flex-1">
                <NuxtLink v-if="item.listingId && linkable" :to="`/shop/${item.listingId}`" class="hover:underline">
                    <TruncateText :text="item.title" class="text-sm font-bold text-steel-50" />
                </NuxtLink>
                <TruncateText v-else :text="item.title" class="text-sm font-bold text-steel-50" />
                <p class="text-xs text-steel-300">NT$ {{ item.unitPrice.toLocaleString('en-US') }} × {{ item.quantity }}</p>
                <ShopAddOnLineNote :quantity="item.quantity" :add-on-quantity="item.addOnQuantity" :add-on-discount="item.addOnDiscount" :add-on-title="item.addOnTitle" />
                <slot name="item-extra" :item="item" />
            </div>
            <ShopAddOnLineSubtotal :unit-price="item.unitPrice" :quantity="item.quantity" :add-on-discount="item.addOnDiscount" />
        </li>
    </ul>
</template>

<script setup lang="ts" generic="T extends OrderItem">
import type { OrderItem } from "~/types/order"

// 訂單商品明細（買家訂單頁、站長訂單管理共用）：圖片、標題、單價 × 數量、小計；圖片是下單當下的快照
withDefaults(defineProps<{
    items: T[]
    linkable?: boolean //標題連到商品頁
}>(), { linkable: true })

const { getModelFinishImagePublicUrl, getModelMainImagePublicUrl } = useMyModelImg()
function imageUrl(item: OrderItem) {
    if (!item.image) return ''
    return item.imageType === 'main' ? getModelMainImagePublicUrl(item.image) : getModelFinishImagePublicUrl(item.image)
}
</script>
