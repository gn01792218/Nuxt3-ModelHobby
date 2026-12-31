<template>
    <main>
        <SectionTitle title="模型出清" icon="i-heroicons-shopping-bag" />
        <ShopVacationNotice v-if="listVacation" class="mb-4" :active="listVacation" hint="商品仍可瀏覽，也可在商品頁加入購物車，恢復營業後即可結帳" />
        <CouponPromotionList class="mb-4" />
        <ShopAddOnZone class="mb-4" :listings="listings" />
        <ShowcasePanel>
            <div v-if="pending" class="py-10 text-center text-earth-100">載入中...</div>
            <div v-else-if="!listings.length" class="py-10 text-center text-earth-100">目前沒有商品</div>
            <template v-else>
            <ModelFilterPanel
                v-model:brand="selectedBrand"
                v-model:type="selectedType"
                v-model:scale="selectedScale"
                v-model:theme="selectedTheme"
                v-model:keyword="selectedKeyword"
                :brand-options="brandOptions"
                :type-options="typeOptions"
                :scale-options="scaleOptions"
                :theme-options="themeOptions"
                @reset="reSetFilter"
            >
                <template #actions>
                    <!-- 排序常駐在搜尋框旁，不收進篩選條件 -->
                    <MySelect
                        v-model="selectedSort"
                        :options="sortOptions"
                        aria-label="排序方式"
                        select-class="w-auto rounded-sm bg-olive-900/60 font-mono text-sm text-olive-50 ring-1 ring-olive-400/30 focus:ring-2 focus:ring-acent-400"
                    />
                </template>
            </ModelFilterPanel>

            <div v-if="!displayListings.length" class="py-10 text-center text-earth-100">目前沒有符合條件的商品</div>
            <CardGrid v-else>
                <ShopListingCard v-for="listing in displayListings" :key="listing.id" :listing="listing" />
            </CardGrid>
            </template>
        </ShowcasePanel>
        <p class="mt-4 text-center text-xs text-steel-400">
            下單前請先閱讀 <NuxtLink to="/terms" class="underline">服務條款與下單須知</NuxtLink>
        </p>
    </main>
</template>

<script setup lang="ts">
import useShopAPI from "~/composables/api/useShopAPI"
import { ListingSort } from "~/types/shop"
import type { Model } from "~/types/model"
import { readQueryCode, toQueryCode } from "~/utils/queryState"

usePageSeo(() => ({
    title: '模型出清',
    description: '個人模型庫存出清，照標價販售，可台中面交或 7-11、全家超商取貨。',
}))

const { useListings } = useShopAPI()
const { data, pending } = await useListings()
const listings = computed(() => data.value ?? [])
// 休假橫幅：全站休假，或列表上的商品全都是休假中的賣家（只有部分賣家休假時由商品卡片各自標示）
const { getListingsVacation } = useShopVacation()
const listVacation = computed(() => getListingsVacation(listings.value))

// 篩選沿用 useModelFilter：先篩出符合條件的模型，再保留對應模型的商品
const listingModels = computed(() => listings.value.map(listing => listing.model as Model))
const {
    brandOptions,
    scaleOptions,
    typeOptions,
    themeOptions,
    selectedBrand,
    selectedScale,
    selectedType,
    selectedTheme,
    selectedKeyword,
    filteredModels,
    reSetFilter: reSetOptionFilter,
} = useModelFilter(listingModels, { optionsSource: 'models', query: {} })

const sortOptions = Object.values(ListingSort)
const selectedSort = ref<ListingSort>(ListingSort.最新上架)
//排序名稱含「：→」等符號，網址改用英文代碼
const SORT_QUERY_CODES: Record<string, ListingSort> = {
    latest: ListingSort.最新上架,
    'price-asc': ListingSort.價格低到高,
    'price-desc': ListingSort.價格高到低,
}
useQuerySync({
    sort: { state: selectedSort, defaultValue: ListingSort.最新上架, fromQuery: raw => readQueryCode(raw, SORT_QUERY_CODES), toQuery: value => toQueryCode(value, SORT_QUERY_CODES) },
})

const displayListings = computed(() => {
    const modelIds = new Set(filteredModels.value.map(model => model.id))
    return sortListings(listings.value.filter(listing => modelIds.has(listing.modelId)), selectedSort.value)
})

function reSetFilter() {
    reSetOptionFilter()
    selectedSort.value = ListingSort.最新上架
}
</script>
