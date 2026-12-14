<template>
    <FormModal v-slot="{ requestClose }" v-model="isOpen" :busy="submitting" :dirty="isDirty">
        <div class="p-4 space-y-3">
            <h2 class="text-lg font-bold">賣出商品</h2>
            <p class="text-sm text-steel-500">
                {{ getListingTitle(listing) }}（購買紀錄 #{{ listing.purchaseInfo.id }}，可賣出 {{ sellable }} 件）
            </p>
            <div class="flex gap-2">
                <MyFormGroup :label="`賣出數量（最多 ${sellable}）`" class="flex-1">
                    <MyInput v-model="form.quantity" type="number" placeholder="賣出數量" />
                </MyFormGroup>
                <MyFormGroup label="賣出通路" class="flex-1">
                    <MySelect v-model="form.sellingChannel" :options="SELLING_CHANNEL_OPTIONS" option-attribute="label" value-attribute="value" />
                </MyFormGroup>
            </div>
            <MyFormGroup v-if="form.sellingChannel === SellingChannel.其他" :label="`通路說明（選填，最多 ${SELLING_CHANNEL_NOTE_MAX_LENGTH} 字）`">
                <MyInput v-model="form.sellingChannelNote" placeholder="例如：露天、朋友轉讓" />
            </MyFormGroup>
            <MyFormGroup label="賣出價格（單價）">
                <div class="flex gap-2">
                    <MyInput v-model="price" type="number" placeholder="賣出價格" />
                    <MySelect v-model="form.sellingCurrency" :options="currencyOptions" />
                    <MyInput v-if="form.sellingCurrency === Currency.RMB" v-model="form.sellingExchangeRate" type="number" placeholder="匯率(留空使用預設匯率)" />
                </div>
                <p class="mt-1 flex flex-wrap items-center gap-2 text-xs text-steel-500">
                    <span v-if="manualPrice === null">依通路帶入{{ form.sellingChannel === SellingChannel.蝦皮 ? '蝦皮售價' : '本站售價' }}</span>
                    <template v-else>
                        <span>已手動修改</span>
                        <UButton size="2xs" color="gray" variant="link" :padded="false" label="改回預設售價" @click="manualPrice = null" />
                    </template>
                    <span v-if="purchasePriceTWD !== null">購買價格約 NT$ {{ Math.round(purchasePriceTWD).toLocaleString('en-US') }} / 件</span>
                    <span v-if="estimatedProfit !== null">預估毛利 <span :class="profitClass(estimatedProfit)">{{ profitText(estimatedProfit) }}</span></span>
                </p>
            </MyFormGroup>
            <MyFormGroup label="賣出日期">
                <VDatePicker v-model="form.sellingDate" />
            </MyFormGroup>
            <ul class="list-disc space-y-1 pl-5 text-xs text-steel-500">
                <li>{{ planText }}</li>
                <li v-if="listing.alsoOnShopee && form.sellingChannel !== SellingChannel.蝦皮" class="text-acent-300">這個商品同時掛在蝦皮，記得到蝦皮調整庫存或下架</li>
            </ul>
            <p v-if="formError" class="text-sm text-acent-300" role="alert">{{ formError }}</p>
            <div class="flex justify-end gap-3 pt-2">
                <UButton label="取消" color="gray" variant="outline" :disabled="submitting" @click="requestClose" />
                <UButton label="確認賣出" color="primary" :loading="submitting" @click="submit" />
            </div>
        </div>
    </FormModal>
</template>

<script setup lang="ts">
import useShopAPI from "~/composables/api/useShopAPI"
import { Currency } from "~/types/model"
import { SellingChannel } from "~/types/purchaseInfo"
import { ListingStatus, type Listing, type SellListingRequest, type SellListingResponse } from "~/types/shop"
import { SELLING_CHANNEL_NOTE_MAX_LENGTH } from "~/utils/modelInput"
import { SELLING_CHANNEL_OPTIONS, getDefaultSalePrice, getSellableQuantity, parseSaleInput, planSale } from "~/utils/shopSale"

// 賣出商品：填數量、通路、賣價（依通路帶預設售價，可手動覆寫）、日期；送出後由 server 拆分/更新購買紀錄並扣商品數量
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
const { profitText, profitClass } = useProfit()
const currencyOptions = [Currency.TW, Currency.RMB]

const sellable = computed(() => getSellableQuantity(props.listing))
const form = ref(buildForm())
const manualPrice = ref<number | null>(null) //手動輸入的賣價；null 代表跟著通路帶預設售價
const submitting = ref(false)
const formError = ref('')

function buildForm(): Omit<SellListingRequest, 'sellingPrice'> {
    return {
        quantity: 1,
        sellingChannel: SellingChannel.本站,
        sellingChannelNote: null,
        sellingCurrency: Currency.TW,
        sellingExchangeRate: null,
        sellingDate: new Date(),
    }
}

//有修改時點外面不會關閉，改為確認是否放棄（FormModal）
const { isDirty, markClean } = useFormDirty(() => [form.value, manualPrice.value])

watch(isOpen, (open) => {
    if (!open) return
    form.value = buildForm()
    manualPrice.value = null
    formError.value = ''
    loadShopeeSetting()
    markClean()
}, { immediate: true })

const defaultPrice = computed(() => getDefaultSalePrice(props.listing, form.value.sellingChannel, priceRule.value))
const price = computed<number | null>({
    get: () => manualPrice.value ?? defaultPrice.value,
    set: (value) => { manualPrice.value = value },
})

//購買單價只有站長版模型資料載入後才有；預估毛利用台幣計算
const purchasePriceTWD = computed(() => getPurchaseUnitPriceTWD(props.listing.purchaseInfo.id))
const estimatedProfit = computed(() => {
    const quantity = Number(form.value.quantity)
    if (purchasePriceTWD.value === null || price.value === null || !Number.isInteger(quantity) || quantity < 1) return null
    const saleTWD = toTWD(form.value.sellingCurrency, Number(price.value), 1, form.value.sellingExchangeRate)
    return saleTWD === null || saleTWD === undefined ? null : Math.round((saleTWD - purchasePriceTWD.value) * quantity)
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
    const payload: SellListingRequest = { ...form.value, sellingPrice: price.value }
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
