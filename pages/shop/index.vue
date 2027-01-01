<template>
    <main>
        <SectionTitle title="模型出清" icon="i-heroicons-shopping-bag" />
        <ShopVacationNotice v-if="listVacation" class="mb-4" :active="listVacation" hint="商品仍可瀏覽，也可在商品頁加入購物車，恢復營業後即可結帳" />
        <FestivalGiftBanner class="mb-4" />
        <PokePendingPrizeBanner class="mb-4" />
        <CouponPromotionList class="mb-4" />
        <ShopAddOnZone class="mb-4" :listings="listings" />
        <ShowcasePanel>
            <div v-if="loading" class="py-10 text-center text-earth-100">載入中...</div>
            <div v-else-if="listingsError && !shopKits.length" class="py-10 text-center text-earth-100">商品載入失敗，請重新整理頁面再試一次</div>
            <div v-else-if="!listings.length && !shopKits.length" class="py-10 text-center text-earth-100">目前沒有商品</div>
            <template v-else>
            <!-- 分頁只切換下方商品卡片；數量依目前篩選條件計算（數位套件不受模型篩選影響） -->
            <CountTabs v-model="tabIndex" :items="tabItems" :content="false" tone="olive" class="mb-2" />
            <!-- 數位套件分頁：只有本站賣、獨立結帳，沒有模型篩選 -->
            <template v-if="isDigitalTab">
                <p class="mb-3 text-sm text-earth-100">線上組裝的數位模型：付款確認後派發到你的帳號，剪零件、組裝、上色、貼水貼、擺姿勢都在網站上完成。{{ KIT_NO_REFUND_NOTICE }}。</p>
                <div v-if="!shopKits.length" class="py-10 text-center text-earth-100">目前沒有販售中的數位套件</div>
                <CardGrid v-else>
                    <ShopKitCard v-for="kit in shopKits" :key="kit.slug" :kit="kit" />
                </CardGrid>
            </template>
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
                    <!-- 完成品分頁的快速篩選：直接套用類型篩選（記在網址、算進篩選條件數、重置時一起清掉） -->
                    <ToggleChip
                        v-if="currentTab === 'finished' && typeOptions.includes(ModelType.公仔手辦)"
                        :active="selectedType === ModelType.公仔手辦"
                        :aria-pressed="selectedType === ModelType.公仔手辦"
                        @click="toggleFigureOnly"
                    >
                        只看公仔手辦
                    </ToggleChip>
                    <!-- 排序常駐在搜尋框旁，不收進篩選條件 -->
                    <MySelect
                        v-model="selectedSort"
                        :options="sortOptions"
                        aria-label="排序方式"
                        select-class="w-auto rounded-sm bg-olive-900/60 font-mono text-sm text-olive-50 ring-1 ring-olive-400/30 focus:ring-2 focus:ring-acent-400"
                    />
                </template>
            </ModelFilterPanel>

            <div v-if="!displayListings.length && !allTabKits.length" class="py-10 text-center text-earth-100">這個分頁目前沒有符合條件的商品</div>
            <CardGrid v-else>
                <!-- 全部分頁：數位套件排在最前面（套用品牌、類型、比例、題材篩選時不列，關鍵字比對套件名稱） -->
                <ShopKitCard v-for="kit in allTabKits" :key="kit.slug" :kit="kit" />
                <ShopListingCard v-for="listing in displayListings" :key="listing.id" :listing="listing" />
            </CardGrid>
            </template>
            </template>
        </ShowcasePanel>
        <p class="mt-4 text-center text-xs text-steel-400">
            下單前請先閱讀 <NuxtLink to="/terms" class="underline">服務條款與下單須知</NuxtLink>
        </p>
    </main>
</template>

<script setup lang="ts">
import useShopAPI from "~/composables/api/useShopAPI"
import useKitShopAPI from "~/composables/api/useKitShopAPI"
import { KIT_NO_REFUND_NOTICE } from "~/utils/kitShop"
import { ListingSort } from "~/types/shop"
import { ModelType, type Model } from "~/types/model"
import { readQueryCode, toQueryCode } from "~/utils/queryState"
import { SHOP_TABS, countShopTabs, isInShopTab } from "~/utils/shopCategory"

usePageSeo(() => ({
    title: '模型出清',
    description: '個人模型庫存出清，照標價販售，可台中面交或 7-11、全家超商取貨。',
}))

const { useListings } = useShopAPI()
const { useShopKits } = useKitShopAPI()
// 不 await：瀏覽器端換頁不用等資料回來，先顯示載入中（SSR 仍會等資料、輸出完整內容）；列表 5 分鐘內抓過會直接沿用
const { data, pending, error: listingsError } = useListings()
const { data: kitData, pending: kitPending } = useShopKits()
const loading = computed(() => (pending.value && !data.value) || (kitPending.value && !kitData.value))
const shopKits = computed(() => kitData.value ?? [])
const listings = computed(() => data.value ?? [])
// 休假橫幅：全站休假，或列表上的商品全都是休假中的賣家（只有部分賣家休假時由商品卡片各自標示）
const { getListingsVacation } = useShopVacation()
const listVacation = computed(() => getListingsVacation(listings.value))

// 分頁：全部／組裝模型／完成品模型/公仔／場景與配件，最後是數位套件（不是模型商品，另外接在後面），網址存英文代碼
const tabIndex = ref(0)
const DIGITAL_TAB_INDEX = SHOP_TABS.length
const TAB_QUERY_CODES: Record<string, number> = { ...Object.fromEntries(SHOP_TABS.map((tab, index) => [tab.code, index])), digital: DIGITAL_TAB_INDEX }
const isDigitalTab = computed(() => tabIndex.value === DIGITAL_TAB_INDEX)
const currentTab = computed(() => SHOP_TABS[tabIndex.value]?.code ?? 'all')

// 篩選沿用 useModelFilter：先篩出符合條件的模型，再保留對應模型的商品；下拉選項只列目前分頁有的值
const listingModels = computed(() => listings.value.map(listing => listing.model as Model))
const tabModels = computed(() => listings.value.filter(listing => isInShopTab(listing, currentTab.value)).map(listing => listing.model as Model))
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
} = useModelFilter(listingModels, { optionsSource: 'models', optionsModels: tabModels, query: {} })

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
    tab: { state: tabIndex, defaultValue: 0, fromQuery: raw => readQueryCode(raw, TAB_QUERY_CODES), toQuery: index => toQueryCode(index, TAB_QUERY_CODES) },
})

// 符合篩選條件的商品（不分分頁），分頁數量與目前分頁的卡片都從這裡取
const filteredListings = computed(() => {
    const modelIds = new Set(filteredModels.value.map(model => model.id))
    return listings.value.filter(listing => modelIds.has(listing.modelId))
})
const tabItems = computed(() => {
    const counts = countShopTabs(filteredListings.value)
    return [
        ...SHOP_TABS.map(tab => ({ label: tab.label, count: tab.code === 'all' ? counts.all + matchedKits.value.length : counts[tab.code] })),
        { label: '數位套件', count: shopKits.value.length },
    ]
})
// 全部分頁也列出數位套件：不是模型，套用模型篩選時不列；關鍵字比對套件名稱與簡介
const matchedKits = computed(() => {
    if (selectedBrand.value || selectedType.value || selectedScale.value || selectedTheme.value) return []
    const keyword = selectedKeyword.value.trim().toLowerCase()
    return keyword ? shopKits.value.filter(kit => `${kit.title} ${kit.summary}`.toLowerCase().includes(keyword)) : shopKits.value
})
const allTabKits = computed(() => currentTab.value === 'all' ? matchedKits.value : [])
const displayListings = computed(() =>
    sortListings(filteredListings.value.filter(listing => isInShopTab(listing, currentTab.value)), selectedSort.value)
)

function toggleFigureOnly() {
    selectedType.value = selectedType.value === ModelType.公仔手辦 ? '' : ModelType.公仔手辦
}
// 「只看公仔手辦」只屬於完成品分頁，切到其他分頁時取消，避免其他分頁被篩成只剩公仔
watch(currentTab, (tab) => {
    if (tab !== 'finished' && selectedType.value === ModelType.公仔手辦) selectedType.value = ''
})

function reSetFilter() {
    reSetOptionFilter()
    selectedSort.value = ListingSort.最新上架
}
</script>
