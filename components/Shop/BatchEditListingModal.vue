<template>
    <FormModal
        v-model="isOpen"
        size="lg"
        :title="`批次編輯（${visibleListings.length} 筆）`"
        description="各筆帶入目前的設定，可個別修改或用下方共用設定套用到全部；標題、實拍照、影片請逐筆編輯。已售完的商品狀態維持已售完。"
        :submit-label="`儲存 ${visibleListings.length} 筆`"
        :submit-disabled="!visibleListings.length || visibleListings.length > MAX_BATCH_LISTINGS"
        :error="visibleListings.length > MAX_BATCH_LISTINGS ? `一次最多編輯 ${MAX_BATCH_LISTINGS} 筆，請先移除一些。` : undefined"
        :busy="submitting"
        :dirty="isDirty"
        @submit="submit"
    >
        <!-- 共用設定：按「套用到全部」或勾選全部才會改到各筆，描述要勾「取代全部商品描述」才會改 -->
        <FormSection title="共用設定" :columns="1">
            <MyFormGroup label="售價規則（四捨五入）">
                <div class="flex flex-wrap items-center gap-2">
                    <MySelect v-model="priceRule.base" :options="priceBaseOptions" option-attribute="label" value-attribute="value" aria-label="售價基準" />
                    <MySelect v-model="priceRule.mode" :options="priceRuleOptions" option-attribute="label" value-attribute="value" aria-label="售價規則" />
                    <MyInput v-model="priceRule.value" type="number" class="w-28" :placeholder="rulePlaceholder" aria-label="規則數值" />
                    <UButton label="套用到全部" color="primary" variant="soft" @click="applyRuleToAll" />
                </div>
                <p class="mt-1 text-xs text-steel-600 dark:text-steel-300">依目前售價時以儲存前的售價計算，可輸入負數（例如 -100 代表每件減 100 元）。</p>
            </MyFormGroup>
            <div class="flex flex-wrap items-center gap-2">
                <UButton size="xs" label="全部設為上架中" color="primary" variant="soft" @click="setAllStatus(ListingStatus.上架中)" />
                <UButton size="xs" label="全部設為已下架" color="primary" variant="soft" @click="setAllStatus(ListingStatus.已下架)" />
                <UButton size="xs" label="蝦皮售價全部改依加價規則" color="primary" variant="soft" @click="clearAllShopeePrice" />
                <UButton size="xs" label="回饋模幣全部清空＝依全站比例" color="primary" variant="soft" @click="clearAllCoinReward" />
            </div>
            <div class="flex flex-wrap gap-4">
                <UCheckbox :model-value="isAllChecked('meetupOnly')" :indeterminate="isPartlyChecked('meetupOnly')" label="全部僅限面交" @update:model-value="(value: boolean) => setAll('meetupOnly', value)" />
                <UCheckbox :model-value="isAllChecked('alsoOnShopee')" :indeterminate="isPartlyChecked('alsoOnShopee')" label="全部同時掛蝦皮" @update:model-value="(value: boolean) => setAll('alsoOnShopee', value)" />
            </div>
            <p class="text-xs text-steel-600 dark:text-steel-300">回饋模幣（每件）留空時依全站 {{ siteSettings.coinRewardPercent }}% 計算，填 0 不回饋。</p>
            <p class="text-xs text-steel-600 dark:text-steel-300">蝦皮售價留空時依加價規則計算：{{ describePriceRule(shopeePriceRule) }}（在「賣場設定 → 蝦皮匯出設定」修改）。</p>
            <UCheckbox v-model="replaceDescription" label="取代全部商品描述" />
            <MyFormGroup v-if="replaceDescription" label="新的商品描述（全部共用，不開放插圖）">
                <p class="mb-1 text-xs text-acent-600 dark:text-acent-300">儲存後，上方所有商品的描述會整段換成這段內容，原描述裡上傳的插圖會一併刪除。</p>
                <ShopTemplateInsertBar @insert="(content) => descriptionEditor?.insertContent(content)" />
                <RichTextEditor ref="descriptionEditor" v-model="description" :model-id="0" :allow-image="false" />
            </MyFormGroup>
        </FormSection>

        <!-- 逐筆設定 -->
        <ul class="divide-y divide-steel-200 dark:divide-steel-700">
            <li v-for="listing in visibleListings" :key="listing.id" class="space-y-2 py-3">
                <div class="flex items-start gap-2">
                    <div class="min-w-0 flex-1 text-sm">
                        <TruncateText class="font-bold" :text="getListingTitle(listing)" />
                        <p class="text-xs text-steel-600 dark:text-steel-300">
                            購買紀錄 #{{ listing.purchaseInfo.id }}・{{ getStatusLabel(listing.purchaseInfo.status) }} {{ listing.purchaseInfo.amount }} 件
                            <template v-if="listing.reserved">・保留 {{ listing.reserved }} 件</template>
                            <template v-if="getUnitCost(listing.purchaseInfo.id) !== null">・<ShopPurchaseCostHint :purchase-info-id="listing.purchaseInfo.id" collapsible /></template>
                        </p>
                    </div>
                    <UButton icon="i-heroicons-x-mark" size="xs" color="gray" variant="ghost" :aria-label="`不編輯${getListingTitle(listing)}`" :disabled="submitting" @click="hide([listing.id])" />
                </div>
                <div v-if="rows[listing.id]" class="flex flex-wrap items-end gap-2">
                    <MyFormGroup :label="`售價（原 ${listing.price.toLocaleString('en-US')}）`" class="w-32">
                        <MyInput v-model="rows[listing.id].price" type="number" placeholder="售價" />
                    </MyFormGroup>
                    <MyFormGroup :label="`數量（最多 ${listing.purchaseInfo.amount}）`" class="w-32">
                        <MyInput v-model="rows[listing.id].quantity" type="number" placeholder="數量" />
                    </MyFormGroup>
                    <MyFormGroup label="回饋模幣" class="w-32">
                        <MyInput v-model="rows[listing.id].coinReward" type="number" :placeholder="getCoinRewardPlaceholder(rows[listing.id].price, siteSettings.coinRewardPercent, true)" />
                    </MyFormGroup>
                    <MyFormGroup label="狀態" class="w-32">
                        <p v-if="listing.status === ListingStatus.已售完" class="py-1.5 text-sm text-steel-600 dark:text-steel-300">已售完（維持）</p>
                        <MySelect v-else v-model="rows[listing.id].status" :options="statusOptions" option-attribute="label" value-attribute="value" />
                    </MyFormGroup>
                    <UCheckbox v-model="rows[listing.id].meetupOnly" label="僅限面交" class="pb-2" />
                    <UCheckbox v-model="rows[listing.id].alsoOnShopee" label="同時掛蝦皮" class="pb-2" />
                    <MyFormGroup v-if="rows[listing.id].alsoOnShopee" label="蝦皮售價" class="w-36">
                        <MyInput v-model="rows[listing.id].shopeePrice" type="number" :placeholder="getShopeePlaceholder(rows[listing.id])" />
                    </MyFormGroup>
                </div>
                <p v-if="rowErrors[listing.id]" class="text-sm text-acent-600 dark:text-acent-300" role="alert">{{ rowErrors[listing.id] }}</p>
            </li>
        </ul>
    </FormModal>
</template>

<script setup lang="ts">
import useShopAPI from "~/composables/api/useShopAPI"
import { ListingStatus, PriceRuleMode, SalesPlatform, type BatchEditListingItem, type Listing } from "~/types/shop"
import { getStatusLabel } from "~/utils/modelStatus"

// listings 由父層的勾選清單決定；儲存成功或按 X 的商品只從這個彈窗隱藏，不影響父層勾選（還能接著匯出蝦皮等）
const props = defineProps<{
    listings: Listing[]
}>()
const emit = defineEmits<{
    updated: [listings: Listing[]]
}>()
const isOpen = defineModel<boolean>({ default: false })

type RowForm = { price: number | string, shopeePrice: number | string, coinReward: number | string, quantity: number | string, meetupOnly: boolean, alsoOnShopee: boolean, status: ListingStatus }
type RowFlag = 'meetupOnly' | 'alsoOnShopee'
enum PriceBase { 購買成本 = 'purchase', 目前售價 = 'current' }

const { updateListingsBatch } = useShopAPI()
const { getPurchaseUnitPriceTWD: getUnitCost } = usePurchaseUnitPrice()
const { processRemoveFinishInfoImgs } = useS3()
const { sendToast } = useMyToast()
const { siteSettings } = useSiteSettings()
const { priceRule: shopeePriceRule, loadSetting: loadShopeeSetting } = useShopeeExportSetting()

const statusOptions = [
    { value: ListingStatus.上架中, label: '上架中' },
    { value: ListingStatus.已下架, label: '已下架' },
]
const priceBaseOptions = [
    { value: PriceBase.購買成本, label: '依購買成本' },
    { value: PriceBase.目前售價, label: '依目前售價' },
]
const priceRuleOptions = [
    { value: PriceRuleMode.倍率, label: '× 倍率' },
    { value: PriceRuleMode.加固定金額, label: '+ 固定金額' },
]
const priceRule = ref<{ base: PriceBase, mode: PriceRuleMode, value: number | string }>({ base: PriceBase.購買成本, mode: PriceRuleMode.倍率, value: '' })
const rulePlaceholder = computed(() => {
    if (priceRule.value.mode === PriceRuleMode.倍率) return priceRule.value.base === PriceBase.目前售價 ? '例如 0.9' : '例如 1.2'
    return priceRule.value.base === PriceBase.目前售價 ? '例如 -100' : '例如 300'
})
const replaceDescription = ref(false)
const description = ref('')
const rows = ref<Record<number, RowForm>>({})
const rowErrors = ref<Record<number, string>>({})
const hiddenIds = ref<number[]>([])
const submitting = ref(false)
const descriptionEditor = ref<{ insertContent: (html: string) => void } | null>(null)
//有修改時點外面不會關閉，改為確認是否放棄（FormModal）
const { isDirty, markClean } = useFormDirty(() => [replaceDescription.value, description.value, rows.value])

const visibleListings = computed(() => props.listings.filter(listing => !hiddenIds.value.includes(listing.id)))

//打開時依各商品目前的設定重新帶入；之後父層勾選有新增時只補新的，已填的保留
watch(isOpen, (open) => {
    if (!open) return
    replaceDescription.value = false
    description.value = ''
    rows.value = {}
    rowErrors.value = {}
    hiddenIds.value = []
    syncRows()
    loadShopeeSetting()
    markClean()
}, { immediate: true })
watch(() => props.listings, syncRows)

function syncRows() {
    for (const listing of props.listings) {
        rows.value[listing.id] ??= {
            price: listing.price,
            shopeePrice: listing.shopeePrice ?? '',
            coinReward: listing.coinReward ?? '',
            quantity: listing.quantity,
            meetupOnly: listing.meetupOnly,
            alsoOnShopee: listing.alsoOnShopee,
            status: listing.status,
        }
    }
}

//全部移除或都儲存成功時直接關閉
function hide(ids: number[]) {
    hiddenIds.value = [...hiddenIds.value, ...ids]
    if (!visibleListings.value.length) isOpen.value = false
}

//蝦皮售價留空時的提示：依該筆售價與加價規則算出的蝦皮售價
function getShopeePlaceholder(row: RowForm) {
    const price = Number(row.price)
    if (!Number.isInteger(price) || price <= 0) return '依規則'
    return `留空 ${getPlatformPrice({ price, shopeePrice: null }, SalesPlatform.蝦皮, shopeePriceRule.value).toLocaleString('en-US')}`
}

function applyRuleToAll() {
    const rule = { mode: priceRule.value.mode, value: Number(priceRule.value.value) }
    let skipped = 0
    for (const listing of visibleListings.value) {
        const base = priceRule.value.base === PriceBase.目前售價 ? listing.price : getUnitCost(listing.purchaseInfo.id)
        const price = applyPriceRule(base, rule)
        if (price === null) skipped++
        else rows.value[listing.id].price = price
    }
    if (skipped === visibleListings.value.length) {
        const hint = priceRule.value.base === PriceBase.目前售價 ? '請確認規則數值，且算出來的售價要大於 0' : '請確認規則數值，且購買紀錄有購買成本'
        return sendToast({ title: '無法套用售價規則', description: hint, color: 'red' })
    }
    if (skipped) sendToast({ title: `有 ${skipped} 筆沒有套用`, description: '沒有購買成本或算出來不是正數，請手填售價', color: 'ochre' })
}

function setAllStatus(status: ListingStatus) {
    for (const listing of visibleListings.value) {
        if (listing.status !== ListingStatus.已售完) rows.value[listing.id].status = status
    }
}
function clearAllShopeePrice() {
    for (const listing of visibleListings.value) rows.value[listing.id].shopeePrice = ''
}
function clearAllCoinReward() {
    for (const listing of visibleListings.value) rows.value[listing.id].coinReward = ''
}
function isAllChecked(flag: RowFlag) {
    return visibleListings.value.length > 0 && visibleListings.value.every(listing => rows.value[listing.id]?.[flag])
}
function isPartlyChecked(flag: RowFlag) {
    return !isAllChecked(flag) && visibleListings.value.some(listing => rows.value[listing.id]?.[flag])
}
function setAll(flag: RowFlag, value: boolean) {
    for (const listing of visibleListings.value) rows.value[listing.id][flag] = value
}

async function submit() {
    rowErrors.value = {}
    const sharedDescription = replaceDescription.value ? description.value : undefined
    //先在前端檢查，不合法的留在彈窗顯示原因，其餘照常送出（能存的先存）
    const validItems: BatchEditListingItem[] = []
    for (const listing of visibleListings.value) {
        const row = rows.value[listing.id]
        const item: BatchEditListingItem = {
            id: listing.id,
            price: Number(row.price),
            shopeePrice: parsePlatformPriceInput(row.shopeePrice),
            coinReward: parseCoinRewardInput(row.coinReward),
            quantity: Number(row.quantity),
            meetupOnly: row.meetupOnly,
            alsoOnShopee: row.alsoOnShopee,
            //已售完的由 server 維持原狀態，這裡送合法值即可
            status: row.status === ListingStatus.已售完 ? ListingStatus.已下架 : row.status,
        }
        const error = validateListingInput(toBatchEditListingForm(listing, item, sharedDescription), listing.purchaseInfo, listing.reserved)
        if (error) rowErrors.value[listing.id] = error
        else validItems.push(item)
    }
    if (!validItems.length) return sendToast({ title: '沒有可以儲存的項目', description: '請依各筆的提示修正後再送出', color: 'red' })

    submitting.value = true
    const result = await updateListingsBatch({ items: validItems, ...(replaceDescription.value ? { description: description.value } : {}) })
    submitting.value = false
    if (!result) return

    //儲存成功才刪 R2：被取代的舊描述中，已沒有任何地方引用的編輯器插圖
    if (result.orphanDescriptionImages.length) processRemoveFinishInfoImgs([], [], result.orphanDescriptionImages)
    for (const { id, message } of result.failed) rowErrors.value[id] = message
    if (result.updated.length) emit('updated', result.updated)

    const failedCount = Object.keys(rowErrors.value).length
    if (!failedCount) {
        sendToast({ title: `已儲存 ${result.updated.length} 筆`, color: 'green', icon: 'i-heroicons-information-circle' })
        isOpen.value = false
        return
    }
    hide(result.updated.map(listing => listing.id))
    sendToast({ title: `已儲存 ${result.updated.length} 筆，${failedCount} 筆未儲存`, description: '未儲存的項目留在彈窗中，請依提示修正', color: 'ochre' })
}
</script>
