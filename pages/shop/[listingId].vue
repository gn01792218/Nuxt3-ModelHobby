<template>
    <main v-if="listing" class="mx-auto max-w-5xl">
        <NuxtLink to="/shop" class="mb-3 inline-flex items-center gap-1 text-sm text-steel-300 hover:text-steel-100">
            <UIcon name="i-heroicons-arrow-left" /> 回商品列表
        </NuxtLink>
        <div class="grid gap-6 md:grid-cols-2">
            <section>
                <SwiperThumbs v-if="sliderImages.length" :slider-items="sliderImages" />
                <div v-else class="relative aspect-[4/3] w-full overflow-hidden rounded-md bg-olive-950">
                    <ModelCoverImage :model="listing.model" :alt="title" />
                </div>
            </section>
            <section class="space-y-4">
                <div class="flex items-start justify-between gap-3">
                    <h1 class="text-xl sm:text-2xl font-black text-steel-50">{{ title }}</h1>
                    <FavoriteButton v-if="favoriteModel" class="shrink-0 pt-1 text-steel-100" :model="favoriteModel" />
                </div>
                <ModelTagChips :model="listing.model" />
                <ShopPrice :price="listing.price" size="lg" />
                <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                    <dt class="text-steel-400">剩餘數量</dt>
                    <dd :class="available > 0 ? 'text-steel-100' : 'text-acent-400 font-bold'">{{ available > 0 ? `${available} 件` : '已售完' }}</dd>
                    <template v-if="listing.conditionText">
                        <dt class="text-steel-400">商品狀況</dt>
                        <dd class="text-steel-100"><RichTextViewer :content="listing.conditionText" /></dd>
                    </template>
                    <dt class="text-steel-400">取貨方式</dt>
                    <dd class="text-steel-100">
                        <span v-if="listing.meetupOnly" class="rounded-sm bg-earth-600 px-2 py-0.5 text-xs font-bold text-earth-50">僅限面交（{{ SHOP_RULES.meetupCity }}）</span>
                        <span v-else>面交（{{ SHOP_RULES.meetupCity }}）、7-11、全家</span>
                    </dd>
                </dl>
                <div class="space-y-2">
                    <UButton block size="lg" color="primary" disabled label="購物車即將開放" icon="i-heroicons-shopping-cart" />
                    <ShopBankTransferNotice v-if="available > 0 && listing.hasContactInfo" class="text-center" />
                </div>
                <NuxtLink v-if="hasGallery" :to="`/Gallery/${listing.modelId}`" class="inline-flex items-center gap-1 text-sm text-main-300 underline">
                    <UIcon name="i-heroicons-photo" /> 看這款模型的完成作品
                </NuxtLink>
            </section>
        </div>

        <section v-if="listing.description" class="mt-8">
            <h2 class="mb-2 text-lg font-bold text-steel-100">商品描述</h2>
            <RichTextViewer :content="listing.description" class="text-steel-200" />
        </section>

        <section class="mt-8 rounded-xl bg-steel-900/60 p-4 text-steel-200 ring-1 ring-steel-500/30 sm:p-6">
            <h2 class="mb-3 text-lg font-bold text-steel-100">運費說明</h2>
            <ShopShippingFeeTable />
            <h2 class="mb-3 mt-6 text-lg font-bold text-steel-100">下單須知</h2>
            <ShopOrderNotice />
            <h2 class="mb-3 mt-6 text-lg font-bold text-steel-100">交易安全與防詐</h2>
            <ShopAntiFraudNotice />
        </section>
    </main>
    <div v-else-if="error" class="py-20 text-center text-steel-300">
        <p class="mb-4">找不到這個商品，可能已經下架。</p>
        <UButton to="/shop" color="primary" label="回商品列表" />
    </div>
</template>

<script setup lang="ts">
import useShopAPI from "~/composables/api/useShopAPI"
import { useMyModelStore } from "~/store/useMyModelStore"
import { SHOP_RULES } from "~/data/shop"
import type { Model } from "~/types/model"

const listingId = Number(useRoute().params.listingId)
const { useListing } = useShopAPI()
const { data: listing, error } = await useListing(listingId)

const title = computed(() => listing.value ? getListingTitle(listing.value) : '')
const available = computed(() => listing.value ? getListingAvailable(listing.value) : 0)
// 收藏商品＝收藏對應的模型：商品 API 的 model 不帶收藏，改用 store 全部模型中同 id 的模型（toggleFavorite 也是更新 store）
const { allModelList } = storeToRefs(useMyModelStore())
const favoriteModel = computed(() => allModelList.value.find(model => model.id === listing.value?.modelId))
const hasGallery = computed(() => !!listing.value && hasFinishedGallery(listing.value.model as Model))
// 實拍照優先，沒有實拍照時用模型的完成照
const sliderImages = computed(() => {
    if (!listing.value) return []
    if (listing.value.imgs.length) return listing.value.imgs
    return listing.value.model.finish_infos?.[0]?.gallery ?? []
})

useHead(() => ({
    title: title.value ? `${title.value} | 模型出清` : '模型出清',
    meta: [{ name: 'description', content: title.value ? `${title.value}，售價 NT$ ${listing.value?.price}。` : '' }],
}))
</script>
