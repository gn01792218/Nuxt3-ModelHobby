<template>
    <FormModal
        v-model="isOpen"
        title="賣出商品"
        :subtitle="`${getListingTitle(listing)}（購買紀錄 #${listing.purchaseInfo.id}，可賣出 ${sellable} 件）`"
        icon="i-heroicons-banknotes"
        submit-label="確認賣出"
        :error="formError"
        :busy="submitting"
        :dirty="isDirty"
        @submit="submit"
    >
        <FormSection>
            <MyFormGroup :label="`賣出數量（最多 ${sellable}）`">
                <MyInput v-model="form.quantity" type="number" placeholder="賣出數量" />
            </MyFormGroup>
            <MyFormGroup label="賣出日期">
                <DateField v-model="form.sellingDate" label="賣出日期" />
            </MyFormGroup>
            <MyFormGroup label="賣出通路">
                <MySelect v-model="form.sellingChannel" :options="SELLING_CHANNEL_OPTIONS" option-attribute="label" value-attribute="value" />
            </MyFormGroup>
            <MyFormGroup v-if="form.sellingChannel === SellingChannel.其他" :label="`通路說明（選填，最多 ${SELLING_CHANNEL_NOTE_MAX_LENGTH} 字）`">
                <MyInput v-model="form.sellingChannelNote" placeholder="例如：露天、朋友轉讓" />
            </MyFormGroup>
            <MyFormGroup label="賣出價格（單價）" class="sm:col-span-full">
                <div class="flex flex-wrap gap-2">
                    <MyInput v-model="price" type="number" placeholder="賣出價格" class="min-w-32 flex-1" />
                    <MySelect v-model="form.sellingCurrency" :options="CURRENCY_OPTIONS" option-attribute="label" value-attribute="value" />
                    <MyInput v-if="form.sellingCurrency === Currency.RMB" v-model="form.sellingExchangeRate" type="number" placeholder="匯率（留空使用預設匯率）" class="min-w-40 flex-1" />
                </div>
                <p class="mt-1 flex flex-wrap items-center gap-2 text-xs text-steel-600 dark:text-steel-300">
                    <span v-if="!priceEdited">依通路帶入{{ form.sellingChannel === SellingChannel.蝦皮 ? '蝦皮售價' : '本站售價' }}</span>
                    <template v-else>
                        <span>已手動修改</span>
                        <UButton size="2xs" color="gray" variant="link" :padded="false" label="改回預設售價" @click="priceEdited = false" />
                    </template>
                    <ShopPurchaseCostHint :purchase-info-id="listing.purchaseInfo.id" />
                    <span v-if="estimatedProfit !== null">預估毛利<template v-if="form.sellingFees.length">（已扣手續費）</template> <span :class="profitClass(estimatedProfit)">{{ profitText(estimatedProfit) }}</span></span>
                </p>
            </MyFormGroup>
            <ModelFormSellingFeeFields :source="feeSource" :quantity="Number(form.quantity) || 1" class="sm:col-span-full" />
            <MyFormGroup :label="`賣出備註（選填，最多 ${SELLING_NOTE_MAX_LENGTH} 字）`" class="sm:col-span-full">
                <UTextarea v-model="form.sellingNote" :rows="2" autoresize :maxlength="SELLING_NOTE_MAX_LENGTH" placeholder="例如：手續費細項、買家、對帳" />
            </MyFormGroup>
        </FormSection>
        <ul class="list-disc space-y-1 pl-5 text-xs text-steel-600 dark:text-steel-300">
            <li>{{ planText }}</li>
            <li v-if="listing.alsoOnShopee && form.sellingChannel !== SellingChannel.蝦皮" class="text-acent-600 dark:text-acent-300">這個商品同時掛在蝦皮，記得到蝦皮調整庫存或下架</li>
        </ul>
    </FormModal>
</template>

<script setup lang="ts">
import useShopAPI from "~/composables/api/useShopAPI"
import { Currency } from "~/types/model"
import { SellingChannel } from "~/types/purchaseInfo"
import { ListingStatus, type Listing, type SellListingRequest, type SellListingResponse } from "~/types/shop"
import { SELLING_CHANNEL_NOTE_MAX_LENGTH, SELLING_NOTE_MAX_LENGTH } from "~/utils/modelInput"
import { withoutEmptyRows } from "~/utils/purchaseInfoForm"
import type { PurchaseSellingFee } from "~/types/purchaseInfo"
import { CURRENCY_OPTIONS } from "~/utils/currency"
import { SELLING_CHANNEL_OPTIONS, getDefaultSalePrice, getSellableQuantity, parseSaleInput, planSale } from "~/utils/shopSale"

// 賣出商品：填數量、通路、賣價（依通路帶預設售價，可手動覆寫）、日期，可一併記手續費與賣出備註；送出後由 server 拆分/更新購買紀錄並扣商品數量
const props = defineProps<{
    listing: Listing
}>()
const emit = defineEmits<{ sold: [result: SellListingResponse] }>()
const isOpen = defineModel<boolean>({ default: false })

const { sellListing } = useShopAPI()
const { sendToast } = useMyToast()
const { priceRule, loadSetting: loadShopeeSetting } = useShopeeExportSetting()
const { getPurchaseUnitPriceTWD } = usePurchaseUnitPrice()
const { toTWD } = useExchange()
const { profitText, profitClass, getSellingFeeTWD } = useProfit()


const sellable = computed(() => getSellableQuantity(props.listing))
const form = ref(buildForm())
//手動改過賣價後不再跟著通路帶預設售價；清空也算手動（值為 null），不能用 null 判斷，否則刪到最後一個字會被填回預設值
const priceEdited = ref(false)
const manualPrice = ref<number | null>(null)
const submitting = ref(false)
const formError = ref('')

function buildForm(): Omit<SellListingRequest, 'sellingPrice'> & { sellingFees: PurchaseSellingFee[] } {
    return {
        sellingFees: [],
        sellingNote: null,
        quantity: 1,
        sellingChannel: SellingChannel.本站,
        sellingChannelNote: null,
        sellingCurrency: Currency.TW,
        sellingExchangeRate: null,
        sellingDate: new Date(),
    }
}

//有修改時點外面不會關閉，改為確認是否放棄（FormModal）
const { isDirty, markClean } = useFormDirty(() => [form.value, priceEdited.value, manualPrice.value])

watch(isOpen, (open) => {
    if (!open) return
    form.value = buildForm()
    priceEdited.value = false
    manualPrice.value = null
    formError.value = ''
    loadShopeeSetting()
    markClean()
}, { immediate: true })

const defaultPrice = computed(() => getDefaultSalePrice(props.listing, form.value.sellingChannel, priceRule.value))
const price = computed<number | null>({
    get: () => priceEdited.value ? manualPrice.value : defaultPrice.value,
    set: (value) => {
        priceEdited.value = true
        manualPrice.value = value
    },
})

//購買單價只有站長版模型資料載入後才有；預估毛利用台幣計算
const purchasePriceTWD = computed(() => getPurchaseUnitPriceTWD(props.listing.purchaseInfo.id))
//手續費欄位與實收算式用：賣價取目前顯示的價格（依通路帶入或手動輸入）
const feeSource = computed(() => ({ ...form.value, sellingPrice: Number(price.value) || 0 }))
//預估毛利 = 賣出總額 − 手續費（整筆）− 成本 × 件數
const estimatedProfit = computed(() => {
    const quantity = Number(form.value.quantity)
    if (purchasePriceTWD.value === null || price.value === null || !Number.isInteger(quantity) || quantity < 1) return null
    const saleTWD = toTWD(form.value.sellingCurrency, Number(price.value), 1, form.value.sellingExchangeRate)
    if (saleTWD === null || saleTWD === undefined) return null
    return Math.round((saleTWD - purchasePriceTWD.value) * quantity - getSellingFeeTWD(form.value))
})

const planText = computed(() => {
    const quantity = Number(form.value.quantity)
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > sellable.value) return '部分賣出會拆出一筆「已賣出」的購買紀錄，全部賣出則整筆改成「已賣出」'
    const plan = planSale(props.listing, quantity)
    const purchaseText = plan.splitPurchaseInfo ? `從購買紀錄拆出 ${quantity} 件為「已賣出」` : '整筆購買紀錄改成「已賣出」'
    const listingText = plan.listingStatus === ListingStatus.已售完 ? '商品改為已售完' : `商品數量改為 ${plan.listingQuantity}`
    return `${purchaseText}，${listingText}`
})

async function submit() {
    const payload: SellListingRequest = withoutEmptyRows({ ...form.value, sellingPrice: price.value })
    const parsed = parseSaleInput(payload, props.listing)
    formError.value = parsed.error ?? ''
    if (parsed.error !== undefined) return
    submitting.value = true
    const result = await sellListing(props.listing.id, payload)
    submitting.value = false
    if (!result) return
    emit('sold', result)
    isOpen.value = false
    sendToast({ title: '已記錄賣出', description: `賣出 ${parsed.data.quantity} 件`, color: 'green', icon: 'i-heroicons-information-circle' })
}
</script>
