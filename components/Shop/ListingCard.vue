<template>
    <!-- 加入購物車按鈕不能放在連結裡（互動元素不能巢狀），疊在卡片右下角的售價列旁 -->
    <div class="relative transition-transform duration-150 hover:-translate-y-1">
        <NuxtLink :to="`/shop/${listing.id}`" class="block h-full">
            <ShowcaseCard class="relative">
                <div class="relative aspect-[4/3] w-full overflow-hidden bg-olive-950">
                    <ModelCoverImage :model="listing.model" :src="getListingImages(listing)[0]" :finish-fallback="false" :alt="title" sizes="50vw sm:33vw lg:300px" />
                    <div class="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-olive-950/95 to-transparent" />
                    <div v-if="vacation || listing.meetupOnly || badge.isMain || badge.minAddOnPrice !== null || hasKitGift" class="absolute top-2 left-2 flex flex-col items-start gap-1">
                        <span v-if="vacation" class="rounded-sm bg-ochre-300/95 px-2 py-0.5 text-xs font-bold text-earth-950">{{ vacation.kind === VacationKind.Site ? '商店休假中' : '賣家休假中' }}</span>
                        <span v-if="listing.meetupOnly" class="rounded-sm px-2 py-0.5 text-xs font-bold" :class="meetupEnabled ? 'bg-earth-600/90 text-earth-50' : 'bg-steel-700/90 text-steel-50'">{{ meetupEnabled ? '僅限面交' : '僅限面交・面交暫停中' }}</span>
                        <!-- 加購標籤：活動只在瀏覽器端載入，SSR 不輸出 -->
                        <span v-if="badge.isMain" class="rounded-sm bg-acent-700/95 px-2 py-0.5 text-xs font-bold text-acent-50">有加購優惠</span>
                        <span v-if="badge.minAddOnPrice !== null" class="rounded-sm bg-acent-700/95 px-2 py-0.5 text-xs font-bold text-acent-50">加購價 NT$ {{ badge.minAddOnPrice.toLocaleString('en-US') }} 起</span>
                        <span v-if="hasKitGift" class="rounded-sm bg-ochre-300/95 px-2 py-0.5 text-xs font-bold text-earth-950">買就送數位模型</span>
                    </div>
                    <VideoBadge v-if="getListingVideos(listing).length" class="absolute bottom-2 right-2" />
                    <span v-if="available <= 0" class="absolute top-2 right-2 rounded-sm bg-steel-700/90 px-2 py-0.5 text-xs font-bold text-steel-50">已售完</span>
                </div>
                <!-- 資訊區撐滿剩餘高度，售價列推到底部，同一列卡片的售價對齊 -->
                <div class="flex flex-1 flex-col p-2 sm:p-3">
                    <TruncateText class="text-sm sm:text-base font-black tracking-wide text-olive-50" :text="title" />
                    <ModelTagChips class="mt-2" :model="listing.model" />
                    <div class="mt-auto space-y-1 pt-2">
                        <ShopPlatformSaving :price="listing.price" :platform-prices="listing.platformPrices" />
                        <!-- 售價與剩餘數量靠左，右側留給加入購物車按鈕 -->
                        <div :class="{ 'pr-12': canAddToCart }">
                            <ShopPrice :price="listing.price" class="block" />
                            <!-- 剩餘件數與回饋模幣同一行，放不下時換行，不佔左上角標籤的位置 -->
                            <span class="flex flex-wrap items-center gap-x-2 text-xs text-olive-300">
                                <span>剩 {{ available }} 件</span>
                                <CoinAmount v-if="coinReward > 0" :amount="coinReward" prefix="回饋 " class="text-ochre-200" />
                            </span>
                        </div>
                    </div>
                </div>
            </ShowcaseCard>
        </NuxtLink>
        <ShopCardCartButton v-if="canAddToCart" :listing="listing" class="absolute bottom-2 right-2 sm:bottom-3 sm:right-3" />
    </div>
</template>

<script setup lang="ts">
import type { PublicListingSummary } from "~/types/shop"
import { VacationKind } from "~/utils/shopVacation"

const props = defineProps<{
    listing: PublicListingSummary
}>()

const title = computed(() => getListingTitle(props.listing))
const available = computed(() => getListingAvailable(props.listing))
//面交暫停時僅限面交的商品買不到，卡片上直接標出，不用點進商品頁才發現
const { meetupEnabled } = useEnabledShippingMethods()
const { badge } = useListingAddOnBadge(toRef(props, 'listing'))
//「買就送」活動標籤：同樣只在瀏覽器端載入
const { forListing } = useKitGiftPromotions()
const hasKitGift = computed(() => forListing(props.listing.id).length > 0)
//商店或賣家休假中：卡片標示，不用點進商品頁才發現（商品頁仍可加入購物車，恢復營業後才能結帳）
const { getListingVacation } = useShopVacation()
const vacation = computed(() => getListingVacation(props.listing))
//買一件回饋幾枚模幣：商品有設定用固定枚數，否則依全站比例；0 不顯示
const { siteSettings } = useSiteSettings()
const coinReward = computed(() => getListingCoinReward(props.listing.price, props.listing.coinReward, siteSettings.value.coinRewardPercent))
//卡片上直接加入購物車：已售完、面交暫停中（僅限面交）、休假中的商品不顯示按鈕
const canAddToCart = computed(() => available.value > 0 && !(props.listing.meetupOnly && !meetupEnabled.value) && !vacation.value)
</script>
