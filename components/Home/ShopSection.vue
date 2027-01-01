<template>
    <section v-if="latestListings.length">
        <ShopVacationNotice v-if="listVacation" class="mb-2" :active="listVacation" hint="商品仍可瀏覽，也可在商品頁加入購物車，恢復營業後即可結帳" />
        <GlowBorder class="rounded-xl">
            <div class="flex items-stretch overflow-hidden rounded-[10px] bg-main-950/70 backdrop-blur-sm">
                <NuxtLink to="/shop" class="flex shrink-0 flex-col items-center justify-center gap-0.5 bg-acent-600 px-3 text-white transition-colors hover:bg-acent-500">
                    <span class="flex items-center gap-1 text-base font-black tracking-widest">
                        <UIcon name="i-heroicons-fire" class="h-5 w-5 animate-pulse" />出清中
                    </span>
                    <span class="flex items-center gap-0.5 text-xs text-acent-100">看全部<UIcon name="i-heroicons-arrow-right" /></span>
                </NuxtLink>
                <div class="shop-marquee min-w-0 flex-1 overflow-hidden py-2">
                    <div class="shop-marquee__track flex w-max" :style="{ animationDuration: `${marqueeDuration}s` }">
                        <div v-for="copy in 2" :key="copy" class="flex shrink-0 gap-2 pr-2" :aria-hidden="copy === 2">
                            <ShopListingMiniCard
                                v-for="(listing, index) in marqueeListings"
                                :key="`${index}-${listing.id}`"
                                :listing="listing"
                                :tabindex="copy === 2 ? -1 : undefined"
                            />
                        </div>
                    </div>
                </div>
            </div>
        </GlowBorder>
    </section>
</template>

<script setup lang="ts">
import useShopAPI from "~/composables/api/useShopAPI"
import { ListingSort } from "~/types/shop"

// 一輪至少要有這麼多張卡，商品少時重複補滿，避免寬螢幕出現空白
const MARQUEE_MIN_ITEMS = 8
// 每張卡跑過所需秒數，決定跑馬燈速度
const SECONDS_PER_ITEM = 4

// 不 await：瀏覽器端換頁不用等列表，資料回來才顯示跑馬燈（SSR 仍會等資料、輸出完整內容）
const { useListings } = useShopAPI()
const { data } = useListings()
const latestListings = computed(() => sortListings(data.value ?? [], ListingSort.最新上架))
// 休假中：跑馬燈上方說明，買家一進首頁就知道暫停接單（判斷與商店列表的橫幅相同）
const { getListingsVacation } = useShopVacation()
const listVacation = computed(() => getListingsVacation(latestListings.value))
const marqueeListings = computed(() => {
    const listings = latestListings.value
    if (!listings.length) return []
    const repeat = Math.ceil(MARQUEE_MIN_ITEMS / listings.length)
    return Array.from({ length: repeat }, () => listings).flat()
})
const marqueeDuration = computed(() => marqueeListings.value.length * SECONDS_PER_ITEM)
</script>

<style scoped>
.shop-marquee {
    mask-image: linear-gradient(to right, transparent, black 24px, black calc(100% - 24px), transparent);
}

/* 內容複製兩份，往左移一份的寬度後無縫接回起點 */
.shop-marquee__track {
    animation: shop-marquee linear infinite;
}

.shop-marquee:hover .shop-marquee__track,
.shop-marquee:active .shop-marquee__track,
.shop-marquee:focus-within .shop-marquee__track {
    animation-play-state: paused;
}

@keyframes shop-marquee {
    to { transform: translateX(-50%); }
}

@media (prefers-reduced-motion: reduce) {
    .shop-marquee {
        overflow-x: auto;
    }
    .shop-marquee__track {
        animation: none;
    }
}
</style>
