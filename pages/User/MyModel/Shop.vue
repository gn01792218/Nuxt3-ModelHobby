<template>
    <main class="space-y-8">
        <section>
            <SectionTitle title="賣場管理" icon="i-heroicons-building-storefront">
                <!-- 賣場設定：上架與交易相關的設定都收在標題列右側這個選單，之後新增的賣場設定都加進來 -->
                <template #actions>
                    <UDropdown :items="shopSettingItems" :popper="{ placement: 'bottom-end' }" :ui="{ width: 'w-60' }">
                        <UButton icon="i-heroicons-cog-6-tooth" color="primary" variant="soft" aria-label="賣場設定">
                            <span class="hidden sm:inline">賣場設定</span>
                        </UButton>
                        <template #group-label="{ item }">
                            <span class="text-xs font-bold text-steel-600 dark:text-steel-300">{{ item.label }}</span>
                        </template>
                        <template #vacation="{ item }">
                            <UIcon :name="item.icon" class="h-5 w-5 shrink-0 self-start text-steel-500 dark:text-steel-400" />
                            <span class="min-w-0 flex-1 text-left">
                                <span class="block">{{ item.label }}</span>
                                <span v-for="note in vacationNotes" :key="note.text" class="block text-xs text-ochre-700 dark:text-ochre-300">{{ note.text }}</span>
                            </span>
                        </template>
                        <template #shipping="{ item }">
                            <UIcon :name="item.icon" class="h-5 w-5 shrink-0 self-start text-steel-500 dark:text-steel-400" />
                            <span class="min-w-0 flex-1 text-left">
                                <span class="block">{{ item.label }}</span>
                                <span v-if="disabledShippingLabels.length" class="block text-xs text-ochre-700 dark:text-ochre-300">暫停：{{ disabledShippingLabels.join('、') }}</span>
                            </span>
                        </template>
                    </UDropdown>
                </template>
            </SectionTitle>
            <ShopVacationAdminAlert class="mb-3" />
            <p class="mb-3 text-sm text-steel-300">狀態為未組裝、已組裝、完成品的購買紀錄可以上架，一筆購買紀錄只能有一個商品。</p>
            <!-- 可上架的購買紀錄來自站長完整版模型清單，載入前顯示骨架，避免數量先少後多 -->
            <OwnerDataGate>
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
                    <!-- 批次編輯、匯出蝦皮 Excel：勾選可跨子分頁累積，匯出彈窗會略過沒勾「同時掛蝦皮」等不符合的商品 -->
                    <ShopSelectionToolbar
                        v-if="listings.length"
                        :all-selected="listingSelection.isAllSelected.value"
                        :partly-selected="listingSelection.isPartlySelected.value"
                        :disabled="!currentListingItems.length"
                        :count="selectedListings.length"
                        @toggle="listingSelection.toggleCurrent"
                        @clear="selectedListingIds = []"
                    >
                        <UButton size="xs" icon="i-heroicons-pencil-square" :label="`批次編輯（${selectedListings.length}）`" color="primary" variant="outline" class="mr-2" :disabled="!selectedListings.length" @click="showBatchEdit = true" />
                        <UButton size="xs" icon="i-heroicons-arrow-down-tray" :label="`匯出蝦皮 Excel（${selectedListings.length}）`" color="primary" :disabled="!selectedListings.length" @click="showShopeeExport = true" />
                    </ShopSelectionToolbar>
                    <CountTabs v-model="listingTabIndex" :items="listingTabItems">
                        <template #item="{ item }">
                            <div v-if="!item.listings.length" class="rounded-md bg-steel-900/60 p-4 text-sm text-steel-300">{{ hasActiveFilter ? '找不到符合篩選條件的商品' : `目前沒有${item.label}的商品` }}</div>
                            <div v-else class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                <UCard
                                    v-for="listing in item.listings"
                                    :key="listing.id"
                                    class="cursor-pointer"
                                    :class="{ 'ring-2 ring-main-500': selectedListingIds.includes(listing.id) }"
                                    :ui="{ body: { padding: 'p-3' } }"
                                    @click="listingSelection.toggleByClick($event, listing.id)"
                                >
                                    <div class="flex gap-3">
                                        <UCheckbox v-model="selectedListingIds" :value="listing.id" class="pt-1" :aria-label="`勾選${getListingTitle(listing)}`" />
                                        <div class="relative h-20 w-24 shrink-0 overflow-hidden rounded bg-olive-950">
                                            <ModelCoverImage :model="listing.model" :src="getListingImages(listing)[0]" :finish-fallback="false" sizes="96px" />
                                        </div>
                                        <div class="min-w-0 flex-1 text-sm">
                                            <TruncateText class="font-bold" :text="listing.model.name_zh" />
                                            <TruncateText v-if="listing.model.brand" class="text-xs text-steel-500" :text="`品牌：${listing.model.brand}`" />
                                            <TruncateText v-if="listing.title" class="text-xs text-steel-500" :text="`標題：${listing.title}`" />
                                            <p>
                                                NT$ {{ listing.price.toLocaleString('en-US') }}
                                                <span v-if="listing.alsoOnShopee" class="text-xs text-steel-500">
                                                    ・蝦皮 NT$ {{ getPlatformPrice(listing, SalesPlatform.蝦皮, shopeePriceRule).toLocaleString('en-US') }}{{ isPlatformPriceFromRule(listing, SalesPlatform.蝦皮, shopeePriceRule) ? '（依規則）' : '' }}
                                                </span>
                                            </p>
                                            <p class="text-xs text-steel-500">
                                                上架 {{ listing.quantity }} / 保留 {{ listing.reserved }} / 可買 {{ getListingAvailable(listing) }}
                                            </p>
                                            <ViewCountBadge kind="listing" :id="listing.id" class="text-steel-500" />
                                        </div>
                                    </div>
                                    <div class="mt-2 flex flex-wrap gap-1">
                                        <UBadge :color="getListingStatusBadgeColor(listing.status)" variant="solid" size="xs">{{ ListingStatus[listing.status] }}</UBadge>
                                        <UBadge v-if="listing.meetupOnly" color="ochre" variant="soft" size="xs">僅限面交</UBadge>
                                        <UBadge v-if="listing.alsoOnShopee" color="orange" variant="soft" size="xs">同時掛蝦皮</UBadge>
                                        <UBadge v-if="listing.status !== ListingStatus.已售完 && !canListPurchaseInfo(listing.purchaseInfo)" color="red" variant="soft" size="xs">購買紀錄狀態不可上架</UBadge>
                                    </div>
                                    <!-- 沒實拍照也沒對應完成照時提醒，直接在這裡選完成資訊對應 -->
                                    <div v-if="shouldSuggestFinishInfoLink(!!listing.imgs.length, getPurchaseInfoFinishInfoId(listing.purchaseInfo), listing.model.finish_infos ?? [])" class="mt-2 space-y-1 rounded bg-steel-900/60 p-2">
                                        <p class="text-xs text-acent-300">沒有實拍照，也還沒對應完成資訊，商品圖只會顯示模型主圖</p>
                                        <ModelDetialPurchaseInfoFinishInfoLinkSelect
                                            :purchase-info-id="listing.purchaseInfo.id"
                                            :linked-finish-info-id="null"
                                            :finish-infos="listing.model.finish_infos"
                                            @linked="(finishInfo) => onFinishInfoLinked(listing.model.id, listing.purchaseInfo.id, finishInfo)"
                                        />
                                    </div>
                                    <div class="mt-3 flex flex-wrap gap-2">
                                        <UButton size="xs" label="編輯" color="primary" @click="openEdit(listing)" />
                                        <UButton v-if="getSellableQuantity(listing) > 0" size="xs" label="賣出商品" color="primary" icon="i-heroicons-banknotes" @click="openSell(listing)" />
                                        <UButton size="xs" :label="listing.status === ListingStatus.上架中 ? '下架' : '重新上架'" color="primary" variant="outline" @click="toggleStatus(listing)" />
                                        <UButton size="xs" label="查看模型" color="gray" variant="outline" :to="getModelAdminPath(listing.model.id)" />
                                        <UButton v-if="listing.status === ListingStatus.上架中" size="xs" label="查看商品頁" color="gray" variant="outline" :to="`/shop/${listing.id}`" />
                                        <UButton size="xs" label="刪除" color="red" variant="outline" @click="deleteTarget = listing" />
                                    </div>
                                </UCard>
                            </div>
                        </template>
                    </CountTabs>
                </template>
                <template #listable>
                    <!-- 批次上架：勾選可跨子分頁累積，全選只選目前子分頁篩選後看得到的 -->
                    <ShopSelectionToolbar
                        v-if="listablePurchaseInfos.length"
                        :all-selected="listableSelection.isAllSelected.value"
                        :partly-selected="listableSelection.isPartlySelected.value"
                        :disabled="!currentListableItems.length"
                        :count="selectedListableItems.length"
                        @toggle="listableSelection.toggleCurrent"
                        @clear="selectedPurchaseInfoIds = []"
                    >
                        <UButton size="xs" icon="i-heroicons-squares-plus" :label="`批次上架（${selectedListableItems.length}）`" color="primary" :disabled="!selectedListableItems.length" @click="showBatchForm = true" />
                    </ShopSelectionToolbar>
                    <CountTabs v-model="listableTabIndex" :items="listableTabItems">
                        <template #item="{ item }">
                            <div v-if="!item.purchaseInfos.length" class="rounded-md bg-steel-900/60 p-4 text-sm text-steel-300">{{ hasActiveFilter ? '找不到符合篩選條件的模型' : `目前沒有${item.label}的可上架購買紀錄` }}</div>
                            <ul v-else class="divide-y divide-steel-700/50 rounded-md bg-steel-900/60">
                                <li
                                    v-for="{ model, purchaseInfo } in item.purchaseInfos"
                                    :key="purchaseInfo.id"
                                    class="flex cursor-pointer items-center gap-3 p-3 text-sm text-steel-100 hover:bg-steel-800/60"
                                    :class="{ 'bg-main-950/60': selectedPurchaseInfoIds.includes(purchaseInfo.id) }"
                                    @click="listableSelection.toggleByClick($event, purchaseInfo.id)"
                                >
                                    <UCheckbox v-model="selectedPurchaseInfoIds" :value="purchaseInfo.id" :aria-label="`勾選${model.name_zh}（購買紀錄 #${purchaseInfo.id}）`" />
                                    <div class="min-w-0 flex-1">
                                        <TruncateText class="font-bold" :text="model.name_zh" />
                                        <TruncateText v-if="model.name_en || model.brand || model.article_number" class="text-xs text-steel-400" :text="[model.name_en, model.brand, model.article_number].filter(Boolean).join('・')" />
                                        <p class="text-xs text-steel-400">購買紀錄 #{{ purchaseInfo.id }}・{{ purchaseInfo.e_commerce_name }}・{{ purchaseInfo.amount }} 件</p>
                                    </div>
                                    <div class="flex shrink-0 flex-col gap-2 sm:flex-row">
                                        <UButton size="xs" label="查看模型" color="gray" variant="outline" :to="getModelAdminPath(model.id)" />
                                        <UButton size="xs" label="上架" color="primary" icon="i-heroicons-plus" @click="openCreate(model, purchaseInfo)" />
                                    </div>
                                </li>
                            </ul>
                        </template>
                    </CountTabs>
                </template>
            </CountTabs>
            </OwnerDataGate>
        </section>

        <ShopTemplateListModal v-model="showTemplateList" />
        <ShopConditionTextModal v-model="showConditionText" />
        <ShopContactInfoModal v-model="showContactInfo" />
        <ShopPaymentAccountListModal v-model="showPaymentInfo" />
        <ShopShippingFeeEditModal v-if="shippingFeeData" v-model="showShippingFee" :source="shippingFeeData" @saved="onShippingFeeSaved" />
        <ShopListingFormModal
            v-if="formSource"
            v-model="showForm"
            :source="formSource"
            @saved="onSaved"
            @finish-info-linked="(finishInfo) => onFinishInfoLinked(formSource!.model.id, formSource!.purchaseInfo.id, finishInfo)"
        />
        <ShopSellListingModal v-if="sellTarget" v-model="showSell" :listing="sellTarget" @sold="onSold" />
        <ShopBatchListingModal
            v-if="showBatchForm"
            v-model="showBatchForm"
            :items="selectedListableItems"
            @created="onBatchCreated"
            @remove="(id) => listableSelection.unselect([id])"
        />
        <ShopBatchEditListingModal
            v-if="showBatchEdit"
            v-model="showBatchEdit"
            :listings="selectedListings"
            @updated="(updated) => updated.forEach(listing => replaceItemById(listings, listing))"
        />
        <ShopShopeeExportSettingModal v-model="showShopeeSetting" @update:model-value="onShopeeSettingToggle" />
        <ShopShopeeExportModal
            v-if="showShopeeExport"
            v-model="showShopeeExport"
            :listings="selectedListings"
            @open-setting="openShopeeSettingFromExport"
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
import { ListingStatus, SalesPlatform, type LinkedFinishInfo, type Listing, type ListingFormSource } from "~/types/shop"
import { ALL_SHIPPING_METHODS, type ShippingFeeTable } from "~/data/shop"
import { replaceItemById } from "~/utils/replaceItemById"
import { getModelAdminPath } from "~/utils/modelRoute"
import { tabQueryField } from "~/utils/queryState"

const { getAdminListings, updateListing, deleteListing, useShippingFeeTable } = useShopAPI()
//蝦皮售價沒手填的商品依加價規則顯示；設定彈窗儲存後共用狀態會跟著更新
const { priceRule: shopeePriceRule, loadSetting: loadShopeeSetting } = useShopeeExportSetting()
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
const currentListableItems = computed(() => listableTabItems.value[listableTabIndex.value]?.purchaseInfos ?? [])
const listableSelection = useTabSelection(currentListableItems, ({ purchaseInfo }) => purchaseInfo.id)
const { selectedIds: selectedPurchaseInfoIds } = listableSelection
const showBatchForm = ref(false)
const selectedListableItems = computed(() => {
    const selected = new Set(selectedPurchaseInfoIds.value)
    return listablePurchaseInfos.value.filter(({ purchaseInfo }) => selected.has(purchaseInfo.id))
})
function onBatchCreated(created: Listing[]) {
    listings.value.unshift(...created)
    listableSelection.unselect(created.map(listing => listing.purchaseInfoId))
}

// 批次編輯與匯出蝦皮 Excel 共用的勾選：存商品 id，跨子分頁累積；刪除的商品自動排除
const currentListingItems = computed(() => listingTabItems.value[listingTabIndex.value]?.listings ?? [])
const listingSelection = useTabSelection(currentListingItems, listing => listing.id)
const { selectedIds: selectedListingIds } = listingSelection
const selectedListings = computed(() => {
    const selected = new Set(selectedListingIds.value)
    return listings.value.filter(listing => selected.has(listing.id))
})
const showBatchEdit = ref(false)
const showShopeeExport = ref(false)
const showShopeeSetting = ref(false)
//從匯出彈窗修改設定：先關匯出彈窗再開設定（避免兩個彈窗疊在一起），設定關閉後回到匯出彈窗
const reopenShopeeExport = ref(false)
function openShopeeSettingFromExport() {
    showShopeeExport.value = false
    reopenShopeeExport.value = true
    showShopeeSetting.value = true
}
function onShopeeSettingToggle(open: boolean) {
    if (open || !reopenShopeeExport.value) return
    reopenShopeeExport.value = false
    showShopeeExport.value = true
}

//分頁停在哪一頁也放進網址，用分頁名稱表示（預設分頁不寫進網址）
useQuerySync({
    'tab': tabQueryField(sectionTabIndex, SECTION_TABS.map(tab => tab.label)),
    'listing-tab': tabQueryField(listingTabIndex, LISTING_TAB_STATUSES.map(status => ListingStatus[status])),
    'listable-tab': tabQueryField(listableTabIndex, LISTABLE_TAB_STATUSES.map(status => ModelStatus[status])),
})

//商品卡片的瀏覽次數：每次進到這頁重新抓，背景載入不擋畫面
const { load: loadListingViewCounts } = useItemViewCounts('listing')
onMounted(async () => {
    loadListingViewCounts()
    setLoadingState(true)
    const [adminListings] = await Promise.all([getAdminListings(), loadTemplates(true), loadShopeeSetting()])
    listings.value = adminListings ?? []
    setLoadingState(false)
})

//常用訊息範本：按鈕顯示數量，列表與新增/編輯/刪除在彈窗內
const { templates, loadTemplates } = useListingTemplates()
const showTemplateList = ref(false)
//賣場設定（標題列右側的齒輪選單）：分「上架」與「交易」兩組，每組第一項是不能點的分組標題（slot: group-label）
const showConditionText = ref(false)
const showContactInfo = ref(false)
const showPaymentInfo = ref(false)
//休假模式：選單標出休假中或已排定的商店；設定由頁面上方的 ShopVacationAdminAlert 讀取，彈窗也在那裡
const { notes: vacationNotes, showModal: showVacationModal } = useAdminVacation()
function groupLabel(label: string) {
    return { label, slot: 'group-label', disabled: true, class: 'cursor-default opacity-100' }
}
const shopSettingItems = computed(() => [
    [
        groupLabel('上架'),
        { label: `常用上架訊息（${templates.value.length}）`, icon: 'i-heroicons-chat-bubble-bottom-center-text', click: () => { showTemplateList.value = true } },
        { label: '商品狀況文字', icon: 'i-heroicons-clipboard-document-check', click: () => { showConditionText.value = true } },
        { label: '蝦皮匯出設定', icon: 'i-heroicons-table-cells', click: () => { showShopeeSetting.value = true } },
    ],
    [
        groupLabel('交易'),
        { label: '休假模式', icon: 'i-heroicons-moon', slot: 'vacation', click: () => { showVacationModal.value = true } },
        { label: '取貨與運費', icon: 'i-heroicons-truck', slot: 'shipping', click: openShippingFee },
        { label: '收款帳號', icon: 'i-heroicons-building-library', click: () => { showPaymentInfo.value = true } },
        { label: '聯絡資訊', icon: 'i-heroicons-chat-bubble-left-right', click: () => { showContactInfo.value = true } },
    ],
])

//取貨與運費：與前台共用同一份運費表（同 key），儲存後直接更新，前台元件也跟著顯示新設定；還沒載到或載入失敗時點選才重抓
const { data: shippingFeeData, refresh: refreshShippingFee } = useShippingFeeTable()
//選單上直接標出暫停中的取貨方式，不用打開彈窗就知道
const disabledShippingLabels = computed(() => {
    const table = shippingFeeData.value
    if (!table) return []
    const enabled = getEnabledShippingMethods(table)
    return ALL_SHIPPING_METHODS.filter(method => !enabled.includes(method)).map(getShippingMethodLabel)
})
const showShippingFee = ref(false)
async function openShippingFee() {
    if (!shippingFeeData.value) await refreshShippingFee()
    if (!shippingFeeData.value) return sendToast({ title: '取貨與運費設定載入失敗', description: '請稍後再試', color: 'red' })
    showShippingFee.value = true
}
function onShippingFeeSaved(saved: ShippingFeeTable) {
    shippingFeeData.value = saved
}

function openCreate(model: Model, purchaseInfo: PurchaseInfo) {
    formSource.value = { model, purchaseInfo }
    showForm.value = true
}

function openEdit(listing: Listing) {
    formSource.value = { model: listing.model, purchaseInfo: listing.purchaseInfo, listing }
    showForm.value = true
}

//從購買紀錄改對應完成資訊後，同步這筆購買紀錄的商品完成照，以及我的模型資料裡的購買紀錄
function onFinishInfoLinked(modelId: number, purchaseInfoId: number, finishInfo: LinkedFinishInfo | null) {
    for (const listing of listings.value) {
        if (listing.purchaseInfo.id === purchaseInfoId) listing.purchaseInfo.finishInfo = finishInfo
    }
    const purchaseInfo = myModelList.value.find(item => item.id === modelId)?.purchase_infos?.find(info => info.id === purchaseInfoId)
    if (purchaseInfo) purchaseInfo.finishInfoId = finishInfo?.id ?? null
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

//賣出商品：成功後同步商品與我的模型資料裡的購買紀錄（原紀錄與拆出的已賣出紀錄）
const { sellTarget, showSell, openSell, onSold } = useSellListing({
    getListings: () => listings.value,
    getPurchaseInfos: (listing) => myModelList.value.find(model => model.id === listing.modelId)?.purchase_infos,
})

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
