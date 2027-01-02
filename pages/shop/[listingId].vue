<template>
    <main v-if="listing" class="mx-auto max-w-5xl">
        <NuxtLink to="/shop" class="mb-3 inline-flex items-center gap-1 text-sm text-steel-300 hover:text-steel-100">
            <UIcon name="i-heroicons-arrow-left" /> 回商品列表
        </NuxtLink>
        <!-- md 以上：主圖在左欄、商品資訊在右欄，縮圖列在第二列橫跨兩欄（圖片區用 md:contents 讓主圖與縮圖直接成為格線項目）；手機依序主圖→縮圖→資訊 -->
        <!-- grid-cols-1 與各區塊的 min-w-0：欄寬不被 Swiper 內部很寬的軌道撐開，避免手機版超出螢幕 -->
        <div class="grid grid-cols-1 gap-6 md:grid-cols-2">
            <section class="min-w-0" :class="sliderImages.length || sliderVideos.length ? 'md:contents' : ''">
                <SwiperThumbs
                    v-if="sliderImages.length || sliderVideos.length"
                    :slider-items="sliderImages"
                    :videos="sliderVideos"
                    :video-title="`${title}影片`"
                    main-class="min-w-0 md:col-start-1 md:row-start-1 md:mb-0"
                    thumbs-class="min-w-0 md:col-span-2 md:row-start-2"
                    :thumbs-per-view-md="6"
                />
                <div v-else class="relative aspect-[4/3] w-full overflow-hidden rounded-md bg-olive-950">
                    <ModelCoverImage :model="listing.model" :finish-fallback="false" :alt="title" sizes="100vw md:512px" loading="eager" />
                </div>
            </section>
            <section class="min-w-0 space-y-4 md:col-start-2 md:row-start-1">
                <div class="flex items-start justify-between gap-3">
                    <h1 class="text-xl sm:text-2xl font-black text-steel-50">{{ title }}</h1>
                    <!-- 商店頁的模型列表只在瀏覽器端載入（見 app.vue），收藏按鈕只在瀏覽器端渲染，避免 SSR 與水合結果不一致 -->
                    <div class="flex shrink-0 items-center gap-3 pt-1">
                        <ShareButton :name="titleWithAuthors" />
                        <ClientOnly><FavoriteButton v-if="favoriteModel" class="text-steel-100" :model="favoriteModel" /></ClientOnly>
                    </div>
                </div>
                <ModelTagChips :model="listing.model" />
                <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <ShopPrice :price="listing.price" size="lg" />
                    <p v-if="coinReward > 0" class="text-sm text-ochre-200">
                        <CoinAmount :amount="coinReward" prefix="回饋 " /><span class="text-steel-300">（訂單完成後入帳）</span>
                    </p>
                </div>
                <ShopPlatformSaving variant="detail" :price="listing.price" :platform-prices="listing.platformPrices" />
                <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                    <dt class="text-steel-400">剩餘數量</dt>
                    <dd :class="available > 0 ? 'text-steel-100' : 'text-acent-400 font-bold'">{{ available > 0 ? `${available} 件` : '已售完' }}</dd>
                    <template v-if="listing.conditionText">
                        <dt class="text-steel-400">商品狀況</dt>
                        <dd class="text-steel-100"><RichTextViewer :content="listing.conditionText" /></dd>
                    </template>
                    <dt class="text-steel-400">取貨方式</dt>
                    <dd class="text-steel-100">
                        <template v-if="listing.meetupOnly">
                            <span class="rounded-sm bg-earth-600 px-2 py-0.5 text-xs font-bold text-earth-50">僅限面交（{{ SHOP_RULES.meetupCity }}）</span>
                            <span v-if="meetupPaused" class="ml-2 text-acent-300">面交暫停中</span>
                        </template>
                        <span v-else>{{ allowedMethods.map(getShippingMethodLabel).join('、') }}</span>
                    </dd>
                </dl>
                <UButton v-if="available <= 0" block size="lg" color="gray" disabled label="已售完" />
                <!-- 僅限面交的商品在站長關閉面交時暫時不能購買（也不提供聯絡賣家面交） -->
                <div v-else-if="meetupPaused" class="space-y-2">
                    <UButton block size="lg" color="gray" disabled label="面交暫停中，暫時無法購買" />
                    <p class="text-xs text-steel-300">此商品僅限面交，賣家目前暫停面交，恢復後即可購買。</p>
                </div>
                <template v-else>
                    <!-- 休假中仍可加入購物車與聯絡賣家，恢復營業後才能結帳 -->
                    <ShopVacationNotice v-if="vacation" :active="vacation" hint="可先加入購物車，恢復營業後即可結帳" />
                    <ShopAddToCartButton :listing="listing" :add-on-groups="addOnGroups" />
                    <ShopContactBuyButton v-if="listing.hasContactInfo" :listing="listing" />
                    <!-- 加購活動只在瀏覽器端載入，加購區與加購價提示 SSR 都不輸出 -->
                    <section v-if="addOnGroups.length" class="space-y-3 rounded-xl bg-acent-950/40 p-4 ring-1 ring-acent-700/60" aria-label="加購優惠">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <h2 class="flex items-center gap-1.5 font-black text-acent-200"><UIcon name="i-heroicons-gift" class="h-5 w-5" aria-hidden="true" />加購優惠</h2>
                            <ShopAddOnRulesButton />
                        </div>
                        <ShopAddOnOfferList :main-listing="listing" :groups="addOnGroups" />
                    </section>
                    <ShopAddOnItemHint v-if="addOnHints.length" :hints="addOnHints" :price="listing.price" />
                    <ShopKitGiftNotice :promotions="forListing(listing.id)" context="listing" />
                </template>
                <NuxtLink v-if="galleryLink" :to="galleryLink.to" class="inline-flex items-center gap-1 text-sm text-main-300 underline">
                    <UIcon name="i-heroicons-photo" /> {{ galleryLink.label }}
                </NuxtLink>
            </section>
        </div>

        <section v-if="listing.description" class="mt-8">
            <h2 class="mb-2 text-lg font-bold text-steel-100">商品描述</h2>
            <RichTextViewer :content="listing.description" class="text-steel-200" />
        </section>

        <section class="mt-8 rounded-xl bg-steel-900/60 p-4 text-steel-200 ring-1 ring-steel-500/30 sm:p-6">
            <!-- 僅限面交的商品不顯示超商運費表與超商專用的下單須知，避免跟上方取貨方式矛盾 -->
            <template v-if="listing.meetupOnly">
                <h2 class="mb-3 text-lg font-bold text-steel-100">取貨說明</h2>
                <p class="text-sm leading-relaxed">此商品僅限面交（{{ SHOP_RULES.meetupCity }}），免運費，時間地點與賣家另外約定。</p>
                <p v-if="meetupPaused" class="mt-1 text-sm font-bold text-acent-300">賣家目前暫停面交，恢復後才能購買。</p>
            </template>
            <template v-else>
                <h2 class="mb-3 text-lg font-bold text-steel-100">運費說明</h2>
                <ShopShippingFeeTable />
            </template>
            <h2 class="mb-3 mt-6 text-lg font-bold text-steel-100">下單須知</h2>
            <ShopOrderNotice :methods="noticeMethods" />
            <h2 class="mb-3 mt-6 text-lg font-bold text-steel-100">交易安全與防詐</h2>
            <ShopAntiFraudNotice />
        </section>

        <section v-if="relatedSections.length" class="mt-8">
            <SectionTitle title="更多商品" icon="i-heroicons-sparkles" />
            <div v-for="(section, index) in relatedSections" :key="section.key" :class="index === 0 ? 'mt-4' : 'mt-6'">
                <p class="mb-2 text-sm font-bold text-steel-300">{{ section.label }}</p>
                <CardGrid>
                    <ShopListingCard v-for="item in section.listings" :key="item.id" :listing="item" />
                </CardGrid>
            </div>
        </section>
    </main>
    <div v-else-if="error" class="py-20 text-center text-steel-300">
        <template v-if="error.statusCode === 404">
            <p class="mb-4">找不到這個商品，可能已經下架。</p>
            <UButton to="/shop" color="primary" label="回商品列表" />
        </template>
        <template v-else>
            <p class="mb-4">商品載入失敗，請稍後再試。</p>
            <div class="flex justify-center gap-3">
                <UButton color="primary" label="重新載入" :loading="status === 'pending'" @click="refresh()" />
                <UButton to="/shop" color="gray" label="回商品列表" />
            </div>
        </template>
    </div>
    <ShopListingDetailSkeleton v-else />
</template>

<script setup lang="ts">
import useShopAPI from "~/composables/api/useShopAPI"
import { useMyModelStore } from "~/store/useMyModelStore"
import { SHOP_RULES, ShippingMethod } from "~/data/shop"
import type { Model } from "~/types/model"
import type { ListingCategoryField } from "~/utils/relatedListings"
import { formatAuthorNames, withAuthorNames } from "~/utils/creator"
import { getListingAuthors } from "~/utils/shopListing"

const listingId = Number(useRoute().params.listingId)
const { useListing, useRelatedListings } = useShopAPI()
//兩支都是 lazy、不 await：換頁時立刻切到商品頁並顯示骨架畫面，資料回來再補上（SSR 仍會等資料抓完才輸出）
const listingFetch = useListing(listingId)
const { data: listing, error, status, refresh } = listingFetch
//找不到商品時 SSR 回真正的 404 狀態碼，搜尋引擎才會移除已下架的商品頁；只在伺服器等，不擋瀏覽器端換頁
if (import.meta.server) {
    await listingFetch
    if (error.value?.statusCode === 404) setResponseStatus(useRequestEvent()!, 404)
}
const { data: allListings } = useRelatedListings()
//加購優惠：這個商品是活動商品時，列出可用加購價帶走的商品（加購品對上公開商品列表，買不到的不列）
const { groups: addOnGroups } = useAddOnGroups(listing, allListings)
//這個商品是加購品時，提示要搭配哪些活動商品才能用加購價購買
const { hints: addOnHints } = useAddOnItemHints(listing, allListings)

const title = computed(() => listing.value ? getListingTitle(listing.value) : '')
const { forListing } = useKitGiftPromotions()
// 頁面標題與分享文字：「名稱 by 創作者」，創作者只取這件商品對應的完成作品
const { creators } = useCreators()
//買一件回饋幾枚模幣：商品有設定用固定枚數，否則依全站比例；0 不顯示
const { siteSettings } = useSiteSettings()
const coinReward = computed(() => listing.value ? getListingCoinReward(listing.value.price, listing.value.coinReward, siteSettings.value.coinRewardPercent) : 0)
const listingAuthors = computed(() => listing.value ? getListingAuthors(listing.value, creators.value) : [])
const titleWithAuthors = computed(() => listing.value ? withAuthorNames(title.value, listingAuthors.value) : '')
// 取貨方式只列站長啟用的；僅限面交的商品在面交關閉時暫時不能購買
const { enabledMethods } = useEnabledShippingMethods()
const allowedMethods = computed(() => listing.value ? getAllowedShippingMethods([listing.value], enabledMethods.value) : [])
const meetupPaused = computed(() => !!listing.value?.meetupOnly && !allowedMethods.value.length)
//面交暫停時下單須知仍列面交相關條目，讓買家知道恢復後的交易方式
const noticeMethods = computed(() => meetupPaused.value ? [ShippingMethod.面交] : allowedMethods.value)
const available = computed(() => listing.value ? getListingAvailable(listing.value) : 0)
// 商店或賣家休假中：購買區上方說明，加入購物車照常
const { getListingVacation } = useShopVacation()
const vacation = computed(() => getListingVacation(listing.value))
// 收藏商品＝收藏對應的模型：商品 API 的 model 不帶收藏，改用 store 全部模型中同 id 的模型（toggleFavorite 也是更新 store）
const { allModelList } = storeToRefs(useMyModelStore())
const favoriteModel = computed(() => allModelList.value.find(model => model.id === listing.value?.modelId))
//商品頁不在 SSR 載入全站清單，收藏按鈕在瀏覽器端才補抓
const { ensureModelList } = useFetchMyModels()
onMounted(ensureModelList)
// 更多商品：同類別/品牌/比例/題材的其他上架商品，各隨機取 8 筆讓每個商品都有曝光機會；都沒有時改列其他商品
// 隨機種子用 useState 產生：SSR 時在伺服器產生並隨頁面傳到瀏覽器，兩邊洗牌結果一致，每次開頁都不同
const relatedSeed = useState(`shop-related-seed-${listingId}`, createRandomSeed)
const RELATED_FIELDS: { field: ListingCategoryField, label: string }[] = [
    { field: 'type', label: '同類別' },
    { field: 'brand', label: '同品牌' },
    { field: 'scale', label: '同比例' },
    { field: 'theme', label: '同題材' },
]
const relatedSections = computed(() => {
    const current = listing.value
    const listings = allListings.value ?? []
    if (!current) return []
    //每區用不同的種子偏移，避免各區洗出相同順序
    const sections = RELATED_FIELDS
        .map(({ field, label }, index) => ({
            key: field,
            label: `${label}商品（${current.model[field]}）`,
            listings: pickRelatedListings(listings, current, field, relatedSeed.value + index),
        }))
        .filter(section => section.listings.length)
    if (sections.length) return sections
    const others = pickOtherListings(listings, current, relatedSeed.value)
    return others.length ? [{ key: 'others', label: '其他商品', listings: others }] : []
})
// 完成作品連結：購買紀錄有對應的完成資訊時直接帶到展示頁的那一筆塗裝，否則連到整個模型的完成作品
const galleryLink = computed(() => {
    if (!listing.value) return null
    const linked = listing.value.purchaseInfo.finishInfo
    if (linked?.gallery.length) return { to: `/Gallery/${listing.value.modelId}#finish-${linked.id}`, label: '看這件商品的完成作品' }
    if (hasFinishedGallery(listing.value.model as Model)) return { to: `/Gallery/${listing.value.modelId}`, label: '看這款模型的完成作品' }
    return null
})
// 實拍照優先，沒有時用購買紀錄對應的完成照；都沒有就不顯示輪播，改用模型主圖
const sliderImages = computed(() => listing.value ? getListingImages(listing.value) : [])
// 影片排在輪播最前面：商品自己掛的優先，沒有時用購買紀錄對應的完成作品影片
const sliderVideos = computed(() => listing.value ? getListingVideos(listing.value) : [])

// SEO：分享預覽圖用輪播第一張（實拍照或對應完成照），沒有就用模型主圖
const { getModelFinishImagePublicUrl, getModelMainImagePublicUrl } = useMyModelImg()
usePageSeo(() => ({
    title: title.value ? `${titleWithAuthors.value} | 模型出清` : '模型出清',
    // 描述不放售價：分享預覽會長期留在聊天與貼文裡，改價後會變成錯的價格
    description: title.value ? `${title.value}的模型出清商品${listingAuthors.value.length ? `，創作者：${formatAuthorNames(listingAuthors.value)}` : ''}。` : undefined,
    image: sliderImages.value[0]
        ? getModelFinishImagePublicUrl(sliderImages.value[0])
        : listing.value?.model.main_img ? getModelMainImagePublicUrl(listing.value.model.main_img) : undefined,
}))
</script>
