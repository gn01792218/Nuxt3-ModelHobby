<template>
    <main class="space-y-8">
        <section>
            <SectionTitle title="上架管理" icon="i-heroicons-building-storefront">
                <!-- 上架基礎設置：已上架與可上架都會用到，放在標題列右側；之後新增的上架相關設定都加進這個選單 -->
                <template #actions>
                    <UDropdown :items="baseSettingItems" :popper="{ placement: 'bottom-end' }">
                        <UButton icon="i-heroicons-cog-6-tooth" color="primary" variant="soft" aria-label="上架基礎設置">
                            <span class="hidden sm:inline">上架基礎設置</span>
                        </UButton>
                    </UDropdown>
                </template>
            </SectionTitle>
            <p class="mb-3 text-sm text-steel-300">狀態為未組裝、已組裝、完成品的購買紀錄可以上架，一筆購買紀錄只能有一個商品。</p>
            <ModelFilterPanel
                v-if="listings.length || listablePurchaseInfos.length"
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
            />
            <CountTabs v-model="sectionTabIndex" :items="sectionTabItems">
                <template #listed>
                    <CountTabs v-model="listingTabIndex" :items="listingTabItems">
                        <template #item="{ item }">
                            <div v-if="!item.listings.length" class="rounded-md bg-steel-900/60 p-4 text-sm text-steel-300">{{ hasActiveFilter ? '找不到符合篩選條件的商品' : `目前沒有${item.label}的商品` }}</div>
                            <div v-else class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                <UCard v-for="listing in item.listings" :key="listing.id" :ui="{ body: { padding: 'p-3' } }">
                                    <div class="flex gap-3">
                                        <div class="relative h-20 w-24 shrink-0 overflow-hidden rounded bg-olive-950">
                                            <ModelCoverImage :model="listing.model" :src="getListingImages(listing)[0]" :finish-fallback="false" sizes="96px" />
                                        </div>
                                        <div class="min-w-0 flex-1 text-sm">
                                            <TruncateText class="font-bold" :text="listing.model.name_zh" />
                                            <TruncateText v-if="listing.model.brand" class="text-xs text-steel-500" :text="`品牌：${listing.model.brand}`" />
                                            <TruncateText v-if="listing.title" class="text-xs text-steel-500" :text="`標題：${listing.title}`" />
                                            <p>NT$ {{ listing.price.toLocaleString('en-US') }}</p>
                                            <p class="text-xs text-steel-500">
                                                上架 {{ listing.quantity }} / 保留 {{ listing.reserved }} / 可買 {{ getListingAvailable(listing) }}
                                            </p>
                                        </div>
                                    </div>
                                    <div class="mt-2 flex flex-wrap gap-1">
                                        <UBadge :color="getListingStatusBadgeColor(listing.status)" variant="solid" size="xs">{{ ListingStatus[listing.status] }}</UBadge>
                                        <UBadge v-if="listing.meetupOnly" color="amber" variant="soft" size="xs">僅限面交</UBadge>
                                        <UBadge v-if="listing.alsoOnShopee" color="orange" variant="soft" size="xs">同時掛蝦皮</UBadge>
                                        <UBadge v-if="!canListPurchaseInfo(listing.purchaseInfo)" color="red" variant="soft" size="xs">購買紀錄狀態不可上架</UBadge>
                                    </div>
                                    <div class="mt-3 flex flex-wrap gap-2">
                                        <UButton size="xs" label="編輯" color="primary" @click="openEdit(listing)" />
                                        <UButton size="xs" :label="listing.status === ListingStatus.上架中 ? '下架' : '重新上架'" color="primary" variant="outline" @click="toggleStatus(listing)" />
                                        <UButton v-if="listing.status === ListingStatus.上架中" size="xs" label="查看" color="gray" variant="outline" :to="`/shop/${listing.id}`" />
                                        <UButton size="xs" label="刪除" color="red" variant="outline" @click="deleteTarget = listing" />
                                    </div>
                                </UCard>
                            </div>
                        </template>
                    </CountTabs>
                </template>
                <template #listable>
                    <!-- 批次上架：勾選可跨子分頁累積，全選只選目前子分頁篩選後看得到的 -->
                    <div v-if="listablePurchaseInfos.length" class="mb-3 flex flex-wrap items-center gap-3 rounded-md bg-steel-900/60 p-3 text-sm text-steel-100">
                        <UCheckbox
                            :model-value="isCurrentTabAllSelected"
                            :indeterminate="isCurrentTabPartlySelected"
                            :disabled="!currentListableItems.length"
                            label="全選此分頁"
                            @update:model-value="toggleCurrentTabSelection"
                        />
                        <span>已選 {{ selectedListableItems.length }} 筆</span>
                        <UButton v-if="selectedListableItems.length" size="xs" label="清除勾選" color="gray" variant="ghost" @click="selectedPurchaseInfoIds = []" />
                        <UButton class="ml-auto" size="xs" icon="i-heroicons-squares-plus" :label="`批次上架（${selectedListableItems.length}）`" color="primary" :disabled="!selectedListableItems.length" @click="showBatchForm = true" />
                    </div>
                    <CountTabs v-model="listableTabIndex" :items="listableTabItems">
                        <template #item="{ item }">
                            <div v-if="!item.purchaseInfos.length" class="rounded-md bg-steel-900/60 p-4 text-sm text-steel-300">{{ hasActiveFilter ? '找不到符合篩選條件的模型' : `目前沒有${item.label}的可上架購買紀錄` }}</div>
                            <ul v-else class="divide-y divide-steel-700/50 rounded-md bg-steel-900/60">
                                <li v-for="{ model, purchaseInfo } in item.purchaseInfos" :key="purchaseInfo.id" class="flex items-center gap-3 p-3 text-sm text-steel-100">
                                    <UCheckbox v-model="selectedPurchaseInfoIds" :value="purchaseInfo.id" :aria-label="`勾選${model.name_zh}（購買紀錄 #${purchaseInfo.id}）`" />
                                    <div class="min-w-0 flex-1">
                                        <TruncateText class="font-bold" :text="model.name_zh" />
                                        <TruncateText v-if="model.name_en || model.brand || model.article_number" class="text-xs text-steel-400" :text="[model.name_en, model.brand, model.article_number].filter(Boolean).join('・')" />
                                        <p class="text-xs text-steel-400">購買紀錄 #{{ purchaseInfo.id }}・{{ purchaseInfo.e_commerce_name }}・{{ purchaseInfo.amount }} 件</p>
                                    </div>
                                    <UButton size="xs" label="上架" color="primary" icon="i-heroicons-plus" @click="openCreate(model, purchaseInfo)" />
                                </li>
                            </ul>
                        </template>
                    </CountTabs>
                </template>
            </CountTabs>
        </section>

        <ShopTemplateListModal v-model="showTemplateList" />
        <ShopConditionTextModal v-model="showConditionText" />
        <ShopContactInfoModal v-model="showContactInfo" />
        <ShopListingFormModal v-if="formSource" v-model="showForm" :source="formSource" @saved="onSaved" />
        <ShopBatchListingModal
            v-if="showBatchForm"
            v-model="showBatchForm"
            :items="selectedListableItems"
            @created="onBatchCreated"
            @remove="(id) => selectedPurchaseInfoIds = selectedPurchaseInfoIds.filter(selected => selected !== id)"
        />
        <ConfirmModal
            :model-value="!!deleteTarget"
            title="刪除商品"
            :description="`確定要刪除「${deleteTarget ? getListingTitle(deleteTarget) : ''}」？實拍照會一併刪除。`"
            confirm-label="刪除"
            danger
            :loading="deleting"
            @update:model-value="(open) => { if (!open) deleteTarget = null }"
            @confirm="confirmDelete"
        />
    </main>
</template>

<script setup lang="ts">
import useShopAPI from "~/composables/api/useShopAPI"
import { useMyModelStore } from "~/store/useMyModelStore"
import { ModelStatus, type Model } from "~/types/model"
import type { PurchaseInfo } from "~/types/purchaseInfo"
import { ListingStatus, type Listing, type ListingFormSource } from "~/types/shop"
import { replaceItemById } from "~/utils/replaceItemById"
import { readQueryOption, type RawQueryValue } from "~/utils/queryState"

const { getAdminListings, updateListing, deleteListing } = useShopAPI()
const { processRemoveFinishInfoImgs } = useS3()
const { sendToast } = useMyToast()
const { setLoadingState } = useMyModelStore()
const { myModelList } = storeToRefs(useMyModelStore())

const listings = ref<Listing[]>([])
const showForm = ref(false)
const formSource = ref<ListingFormSource>()

const listablePurchaseInfos = computed(() =>
    getListablePurchaseInfos(myModelList.value, listings.value.map(listing => listing.purchaseInfoId))
)

// 已上架與可上架共用同一組篩選：選項列兩邊模型的聯集，切換分頁時選項與已選條件不變
const { matchesKeyword } = useModelKeywordFilter()
const filterSourceModels = computed(() => [...new Map([
    ...listings.value.map(listing => listing.model),
    ...listablePurchaseInfos.value.map(({ model }) => model),
].map(model => [model.id, model])).values()])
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
    reSetFilter,
} = useModelFilter(filterSourceModels, { optionsSource: 'models', query: {} })
const hasActiveFilter = computed(() =>
    [selectedBrand.value, selectedType.value, selectedScale.value, selectedTheme.value, selectedKeyword.value.trim()].some(Boolean)
)
const criteriaModelIds = computed(() => new Set(filterModelsByCriteria(filterSourceModels.value, {
    brand: selectedBrand.value,
    type: selectedType.value,
    scale: selectedScale.value,
    theme: selectedTheme.value,
}).map(model => model.id)))
//品牌/類型/比例/題材比對模型；關鍵字比對模型欄位，商品另外比對商品標題
function matchesFilter(model: Model, extra?: object) {
    const keyword = selectedKeyword.value
    return criteriaModelIds.value.has(model.id) && (!keyword.trim() || matchesKeyword({ ...model, ...extra }, keyword))
}
const filteredListings = computed(() => listings.value.filter(listing => matchesFilter(listing.model, { title: listing.title })))
const filteredListablePurchaseInfos = computed(() => listablePurchaseInfos.value.filter(({ model }) => matchesFilter(model)))

// 外層分頁切換已上架/可上架，預設停在已上架；數量為篩選後的筆數
const SECTION_TABS = [
    { slot: 'listed', label: '已上架' },
    { slot: 'listable', label: '可上架' },
] as const
const sectionTabIndex = ref(0)
const sectionTabItems = computed(() => [
    { ...SECTION_TABS[0], count: filteredListings.value.length },
    { ...SECTION_TABS[1], count: filteredListablePurchaseInfos.value.length },
])

// 已上架依商品狀態分頁，預設停在上架中；分頁內沿用 API 的建立時間新到舊順序，數量為篩選後的筆數
const LISTING_TAB_STATUSES = [ListingStatus.上架中, ListingStatus.已下架, ListingStatus.已售完]
const listingTabIndex = ref(0)
const listingTabItems = computed(() =>
    LISTING_TAB_STATUSES.map((status) => {
        const statusListings = filteredListings.value.filter(listing => listing.status === status)
        return { label: ListingStatus[status], count: statusListings.length, listings: statusListings }
    })
)

// 可上架的購買紀錄依購買紀錄狀態分頁，預設停在已組裝；數量為篩選後的筆數
const LISTABLE_TAB_STATUSES = [ModelStatus.已組裝, ModelStatus.未組裝, ModelStatus.完成品]
const listableTabIndex = ref(0)
const listableTabItems = computed(() =>
    LISTABLE_TAB_STATUSES.map((status) => {
        const purchaseInfos = filteredListablePurchaseInfos.value.filter(({ purchaseInfo }) => purchaseInfo.status === status)
        return { label: ModelStatus[status], count: purchaseInfos.length, purchaseInfos }
    })
)

// 批次上架的勾選：存購買紀錄 id，跨子分頁累積；已上架（不再可上架）的自動排除
const selectedPurchaseInfoIds = ref<number[]>([])
const showBatchForm = ref(false)
const selectedListableItems = computed(() => {
    const selected = new Set(selectedPurchaseInfoIds.value)
    return listablePurchaseInfos.value.filter(({ purchaseInfo }) => selected.has(purchaseInfo.id))
})
const currentListableItems = computed(() => listableTabItems.value[listableTabIndex.value]?.purchaseInfos ?? [])
const isCurrentTabAllSelected = computed(() =>
    currentListableItems.value.length > 0 && currentListableItems.value.every(({ purchaseInfo }) => selectedPurchaseInfoIds.value.includes(purchaseInfo.id))
)
const isCurrentTabPartlySelected = computed(() =>
    !isCurrentTabAllSelected.value && currentListableItems.value.some(({ purchaseInfo }) => selectedPurchaseInfoIds.value.includes(purchaseInfo.id))
)
function toggleCurrentTabSelection(checked: boolean) {
    const currentIds = currentListableItems.value.map(({ purchaseInfo }) => purchaseInfo.id)
    const others = selectedPurchaseInfoIds.value.filter(id => !currentIds.includes(id))
    selectedPurchaseInfoIds.value = checked ? [...others, ...currentIds] : others
}
function onBatchCreated(created: Listing[]) {
    listings.value.unshift(...created)
    const createdIds = new Set(created.map(listing => listing.purchaseInfoId))
    selectedPurchaseInfoIds.value = selectedPurchaseInfoIds.value.filter(id => !createdIds.has(id))
}

//分頁停在哪一頁也放進網址，用分頁名稱表示（預設分頁不寫進網址）
function tabQueryField(state: Ref<number>, labels: string[]) {
    return {
        state,
        defaultValue: 0,
        fromQuery: (raw: RawQueryValue) => {
            const label = readQueryOption(raw, labels)
            return label === undefined ? undefined : labels.indexOf(label)
        },
        toQuery: (index: number) => labels[index],
    }
}
useQuerySync({
    'tab': tabQueryField(sectionTabIndex, SECTION_TABS.map(tab => tab.label)),
    'listing-tab': tabQueryField(listingTabIndex, LISTING_TAB_STATUSES.map(status => ListingStatus[status])),
    'listable-tab': tabQueryField(listableTabIndex, LISTABLE_TAB_STATUSES.map(status => ModelStatus[status])),
})

onMounted(async () => {
    setLoadingState(true)
    const [adminListings] = await Promise.all([getAdminListings(), loadTemplates(true)])
    listings.value = adminListings
    setLoadingState(false)
})

//常用訊息範本：按鈕顯示數量，列表與新增/編輯/刪除在彈窗內
const { templates, loadTemplates } = useListingTemplates()
const showTemplateList = ref(false)
//上架基礎設置（標題列右側的齒輪選單）
const showConditionText = ref(false)
const showContactInfo = ref(false)
const baseSettingItems = computed(() => [[
    { label: `常用上架訊息（${templates.value.length}）`, icon: 'i-heroicons-chat-bubble-bottom-center-text', click: () => { showTemplateList.value = true } },
    { label: '商品狀況文字', icon: 'i-heroicons-clipboard-document-check', click: () => { showConditionText.value = true } },
    { label: '聯絡資訊', icon: 'i-heroicons-banknotes', click: () => { showContactInfo.value = true } },
]])

function openCreate(model: Model, purchaseInfo: PurchaseInfo) {
    formSource.value = { model, purchaseInfo }
    showForm.value = true
}

function openEdit(listing: Listing) {
    formSource.value = { model: listing.model, purchaseInfo: listing.purchaseInfo, listing }
    showForm.value = true
}

function onSaved(listing: Listing) {
    if (listings.value.some(item => item.id === listing.id)) replaceItemById(listings.value, listing)
    else listings.value.unshift(listing)
}

async function toggleStatus(listing: Listing) {
    const status = listing.status === ListingStatus.上架中 ? ListingStatus.已下架 : ListingStatus.上架中
    const payload = { ...toListingForm(listing), status }
    const error = validateListingInput(payload, listing.purchaseInfo, listing.reserved)
    if (error) return sendToast({ title: '無法變更狀態', description: error, color: 'red' })

    setLoadingState(true)
    const updated = await updateListing(listing.id, payload)
    setLoadingState(false)
    if (updated) replaceItemById(listings.value, updated)
}

const deleteTarget = ref<Listing | null>(null)
const deleting = ref(false)

async function confirmDelete() {
    const listing = deleteTarget.value
    if (!listing) return
    deleting.value = true
    const result = await deleteListing(listing.id)
    deleting.value = false
    if (!result) return
    deleteTarget.value = null
    listings.value = listings.value.filter(item => item.id !== listing.id)
    //描述圖片只刪編輯器自己上傳的，貼進描述的完成照不能刪
    processRemoveFinishInfoImgs(listing.imgs, [], extractUploadedDescriptionImageFileNames(listing.description))
    sendToast({ title: '已刪除商品', color: 'green', icon: 'i-heroicons-information-circle' })
}
</script>
