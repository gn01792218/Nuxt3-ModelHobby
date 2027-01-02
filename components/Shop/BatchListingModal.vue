<template>
    <FormModal
        v-model="isOpen"
        size="lg"
        :title="`批次上架（${items.length} 筆）`"
        description="標題顯示模型展示名稱、商品圖使用對應完成照或模型主圖；要改標題或補實拍照請在上架後逐筆編輯。"
        icon="i-heroicons-building-storefront"
        :submit-label="`上架 ${items.length} 筆`"
        :submit-disabled="!items.length || items.length > MAX_BATCH_LISTINGS"
        :error="items.length > MAX_BATCH_LISTINGS ? `一次最多上架 ${MAX_BATCH_LISTINGS} 筆，請先移除一些。` : undefined"
        :busy="submitting"
        :dirty="isDirty"
        @submit="submit"
    >
        <!-- 共用設定：描述與狀態整批套用；僅限面交/同時掛蝦皮勾這裡會套用到全部，下方每筆可再個別調整 -->
        <FormSection title="共用設定" :columns="1">
            <MyFormGroup label="售價規則（依購買成本換算台幣後計算，四捨五入）">
                <div class="flex flex-wrap items-center gap-2">
                    <MySelect v-model="priceRule.mode" :options="priceRuleOptions" option-attribute="label" value-attribute="value" aria-label="售價規則" />
                    <MyInput v-model="priceRule.value" type="number" class="w-28" :placeholder="priceRule.mode === PriceRuleMode.倍率 ? '例如 1.2' : '例如 300'" aria-label="規則數值" />
                    <UButton label="套用到全部" color="primary" variant="soft" @click="applyRuleToAll" />
                </div>
            </MyFormGroup>
            <MyFormGroup label="商品描述（全部共用，不開放插圖）">
                <ShopTemplateInsertBar @insert="(content) => descriptionEditor?.insertContent(content)" />
                <RichTextEditor ref="descriptionEditor" v-model="description" :model-id="0" :allow-image="false" />
            </MyFormGroup>
            <div class="flex flex-wrap gap-4">
                <UCheckbox :model-value="isAllChecked('meetupOnly')" :indeterminate="isPartlyChecked('meetupOnly')" label="全部僅限面交" @update:model-value="(value: boolean) => setAll('meetupOnly', value)" />
                <UCheckbox :model-value="isAllChecked('alsoOnShopee')" :indeterminate="isPartlyChecked('alsoOnShopee')" label="全部同時掛蝦皮" @update:model-value="(value: boolean) => setAll('alsoOnShopee', value)" />
            </div>
            <div class="flex flex-wrap items-center gap-2">
                <p class="text-xs text-steel-600 dark:text-steel-300">回饋模幣（每件）留空時依全站 {{ siteSettings.coinRewardPercent }}% 計算，填 0 不回饋。</p>
                <UButton label="全部清空＝依全站比例" size="xs" color="gray" variant="soft" @click="clearAllCoinReward" />
            </div>
            <p class="text-xs text-steel-600 dark:text-steel-300">蝦皮售價留空時依加價規則計算：{{ describePriceRule(shopeePriceRule) }}（在「賣場設定 → 蝦皮匯出設定」修改）。</p>
            <MyFormGroup label="狀態">
                <MySelect v-model="status" :options="statusOptions" option-attribute="label" value-attribute="value" />
            </MyFormGroup>
        </FormSection>

        <!-- 逐筆設定 -->
        <ul class="divide-y divide-steel-200 dark:divide-steel-700">
            <li v-for="{ model, purchaseInfo } in items" :key="purchaseInfo.id" class="space-y-2 py-3">
                <div class="flex items-start gap-2">
                    <div class="min-w-0 flex-1 text-sm">
                        <TruncateText class="font-bold" :text="model.name_zh" />
                        <p class="text-xs text-steel-600 dark:text-steel-300">
                            購買紀錄 #{{ purchaseInfo.id }}・{{ getStatusLabel(purchaseInfo.status) }} {{ purchaseInfo.amount }} 件
                            <template v-if="getUnitCost(purchaseInfo.id) !== null">・<ShopPurchaseCostHint :purchase-info-id="purchaseInfo.id" collapsible /></template>
                            <template v-else>・沒有購買成本，請手填售價</template>
                        </p>
                    </div>
                    <UButton icon="i-heroicons-x-mark" size="xs" color="gray" variant="ghost" :aria-label="`移除${model.name_zh}`" :disabled="submitting" @click="emit('remove', purchaseInfo.id)" />
                </div>
                <div v-if="rows[purchaseInfo.id]" class="flex flex-wrap items-end gap-2">
                    <MyFormGroup label="售價（台幣）" class="w-32">
                        <MyInput v-model="rows[purchaseInfo.id].price" type="number" placeholder="售價" />
                    </MyFormGroup>
                    <MyFormGroup :label="`數量（最多 ${purchaseInfo.amount}）`" class="w-32">
                        <MyInput v-model="rows[purchaseInfo.id].quantity" type="number" placeholder="數量" />
                    </MyFormGroup>
                    <MyFormGroup label="回饋模幣" class="w-32">
                        <MyInput v-model="rows[purchaseInfo.id].coinReward" type="number" :placeholder="getCoinRewardPlaceholder(rows[purchaseInfo.id].price, siteSettings.coinRewardPercent, true)" />
                    </MyFormGroup>
                    <UCheckbox v-model="rows[purchaseInfo.id].meetupOnly" label="僅限面交" class="pb-2" />
                    <UCheckbox v-model="rows[purchaseInfo.id].alsoOnShopee" label="同時掛蝦皮" class="pb-2" />
                    <MyFormGroup v-if="rows[purchaseInfo.id].alsoOnShopee" label="蝦皮售價" class="w-36">
                        <MyInput v-model="rows[purchaseInfo.id].shopeePrice" type="number" :placeholder="getShopeePlaceholder(rows[purchaseInfo.id])" />
                    </MyFormGroup>
                </div>
                <p v-if="rowErrors[purchaseInfo.id]" class="text-sm text-acent-600 dark:text-acent-300" role="alert">{{ rowErrors[purchaseInfo.id] }}</p>
            </li>
        </ul>
    </FormModal>
</template>

<script setup lang="ts">
import useShopAPI from "~/composables/api/useShopAPI"
import type { Model } from "~/types/model"
import type { PurchaseInfo } from "~/types/purchaseInfo"
import { ListingStatus, PriceRuleMode, SalesPlatform, type BatchListingItem, type Listing } from "~/types/shop"
import { getStatusLabel } from "~/utils/modelStatus"

// items 由父層的勾選清單決定：移除某筆或上架成功後父層會把它從勾選拿掉，這裡只保留各筆的輸入狀態
const props = defineProps<{
    items: { model: Model, purchaseInfo: PurchaseInfo }[]
}>()
const emit = defineEmits<{
    created: [listings: Listing[]]
    remove: [purchaseInfoId: number]
}>()
const isOpen = defineModel<boolean>({ default: false })

type RowForm = { price: number | string, shopeePrice: number | string, coinReward: number | string, quantity: number | string, meetupOnly: boolean, alsoOnShopee: boolean }
type RowFlag = 'meetupOnly' | 'alsoOnShopee'

const { addListingsBatch } = useShopAPI()
const { getPurchaseUnitPriceTWD: getUnitCost } = usePurchaseUnitPrice()
const { sendToast } = useMyToast()
const { siteSettings } = useSiteSettings()
const { priceRule: shopeePriceRule, loadSetting: loadShopeeSetting } = useShopeeExportSetting()

const statusOptions = [
    { value: ListingStatus.上架中, label: '上架中' },
    { value: ListingStatus.已下架, label: '已下架' },
]
const priceRuleOptions = [
    { value: PriceRuleMode.倍率, label: '購買價 × 倍率' },
    { value: PriceRuleMode.加固定金額, label: '購買價 + 固定金額' },
]
const priceRule = ref<{ mode: PriceRuleMode, value: number | string }>({ mode: PriceRuleMode.倍率, value: '' })
const description = ref('')
const status = ref(ListingStatus.上架中)
const rows = ref<Record<number, RowForm>>({})
const rowErrors = ref<Record<number, string>>({})
const submitting = ref(false)
const descriptionEditor = ref<{ insertContent: (html: string) => void } | null>(null)
//有修改時點外面不會關閉，改為確認是否放棄（FormModal）
const { isDirty, markClean } = useFormDirty(() => [priceRule.value, description.value, status.value, rows.value])

//打開時重設共用設定；各筆輸入只補上新加入的，已填的保留（例如部分失敗後修正再送）
watch(isOpen, (open) => {
    if (!open) return
    description.value = ''
    status.value = ListingStatus.上架中
    rows.value = {}
    rowErrors.value = {}
    syncRows()
    loadShopeeSetting()
    markClean()
}, { immediate: true })
watch(() => props.items, syncRows)

function syncRows() {
    //全部移除或都上架成功時直接關閉
    if (isOpen.value && !props.items.length) {
        isOpen.value = false
        return
    }
    for (const { purchaseInfo } of props.items) {
        rows.value[purchaseInfo.id] ??= { price: '', shopeePrice: '', coinReward: '', quantity: purchaseInfo.amount, meetupOnly: false, alsoOnShopee: false }
    }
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
    for (const { purchaseInfo } of props.items) {
        const price = applyPriceRule(getUnitCost(purchaseInfo.id), rule)
        if (price === null) skipped++
        else rows.value[purchaseInfo.id].price = price
    }
    if (skipped === props.items.length) return sendToast({ title: '無法套用售價規則', description: '請確認規則數值，且購買紀錄有購買成本', color: 'red' })
    if (skipped) sendToast({ title: `有 ${skipped} 筆沒有套用`, description: '沒有購買成本或算出來不是正數，請手填售價', color: 'ochre' })
}

function clearAllCoinReward() {
    for (const { purchaseInfo } of props.items) rows.value[purchaseInfo.id].coinReward = ''
}

function isAllChecked(flag: RowFlag) {
    return props.items.length > 0 && props.items.every(({ purchaseInfo }) => rows.value[purchaseInfo.id]?.[flag])
}
function isPartlyChecked(flag: RowFlag) {
    return !isAllChecked(flag) && props.items.some(({ purchaseInfo }) => rows.value[purchaseInfo.id]?.[flag])
}
function setAll(flag: RowFlag, value: boolean) {
    for (const { purchaseInfo } of props.items) rows.value[purchaseInfo.id][flag] = value
}

async function submit() {
    rowErrors.value = {}
    const shared = { description: description.value, status: status.value }
    //先在前端檢查，不合法的留在彈窗顯示原因，其餘照常送出（能建的先建）
    const validItems: BatchListingItem[] = []
    for (const { purchaseInfo } of props.items) {
        const row = rows.value[purchaseInfo.id]
        const item: BatchListingItem = {
            purchaseInfoId: purchaseInfo.id,
            price: Number(row.price),
            shopeePrice: row.alsoOnShopee ? parsePlatformPriceInput(row.shopeePrice) : null,
            coinReward: parseCoinRewardInput(row.coinReward),
            quantity: Number(row.quantity),
            meetupOnly: row.meetupOnly,
            alsoOnShopee: row.alsoOnShopee,
        }
        const error = validateListingInput(toBatchListingForm(item, shared), purchaseInfo)
        if (error) rowErrors.value[purchaseInfo.id] = error
        else validItems.push(item)
    }
    if (!validItems.length) return sendToast({ title: '沒有可以上架的項目', description: '請依各筆的提示修正後再送出', color: 'red' })

    submitting.value = true
    const result = await addListingsBatch({ ...shared, items: validItems })
    submitting.value = false
    if (!result) return

    for (const { purchaseInfoId, message } of result.failed) rowErrors.value[purchaseInfoId] = message
    if (result.created.length) emit('created', result.created)

    const failedCount = Object.keys(rowErrors.value).length
    if (!failedCount) {
        sendToast({ title: `已上架 ${result.created.length} 筆`, color: 'green', icon: 'i-heroicons-information-circle' })
        isOpen.value = false
        return
    }
    sendToast({ title: `已上架 ${result.created.length} 筆，${failedCount} 筆未上架`, description: '未上架的項目留在彈窗中，請依提示修正', color: 'ochre' })
}
</script>
