
<template>
    <section>
        <div class="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-2 sm:flex-wrap sm:overflow-visible">
            <UCard v-for="purchaseInfo in currentModel?.purchase_infos" :key="purchaseInfo.id"
                class="shrink-0 w-[85vw] snap-center sm:w-auto sm:shrink">
                <p>
                    狀態 : {{ getStatusLabel(purchaseInfo.status) }}
                </p>
                <p>
                    購買平台 : {{ purchaseInfo?.e_commerce_name }}
                </p>
                <p>
                    購買價格 : {{ purchaseInfo?.price }} ( {{ purchaseInfo?.currency }} )
                    <template v-if="purchaseInfo.currency !== Currency.TW">
                        <span class="text-sm text-gray-500 dark:text-gray-400">約 {{ toTWD(purchaseInfo.currency, purchaseInfo.price, 1, purchaseInfo.exchangeRate)?.toFixed(2) }} TWD</span>
                    </template>
                    / 數量 {{ purchaseInfo.amount }}
                </p>
                <p>
                    賣出價格 : {{ purchaseInfo?.sellingPrice || 0 }} {{ purchaseInfo?.sellingCurrency?.toUpperCase() }}
                    <template v-if="getProfit(purchaseInfo) !== null">
                        ( <span :class="profitClass(getProfit(purchaseInfo)!)">{{ profitText(getProfit(purchaseInfo)!) }}</span> )
                    </template>
                </p>
                <p v-if="purchaseInfo.status === ModelStatus.已賣出 || purchaseInfo.sellingChannel">
                    賣出通路 : {{ getSellingChannelLabel(purchaseInfo.sellingChannel, purchaseInfo.sellingChannelNote) ?? '未記錄' }}
                </p>
                <p>
                    購買商家 : {{ purchaseInfo?.shop_name }}
                </p>
                <p>
                    購買日期 :
                    <TimeFormator v-if="purchaseInfo.purchase_date" :date="purchaseInfo.purchase_date"/>
                    <span v-else>????/??/??</span>
                </p>
                <p>
                    賣出日期 :
                    <TimeFormator v-if="purchaseInfo.sellingDate" :date="purchaseInfo.sellingDate"/>
                    <span v-else>????/??/??</span>
                </p>
                <!-- owner 可直接在這裡改對應的完成資訊；沒對應時提醒（上架時沒有實拍照就不會顯示完成照） -->
                <div v-if="isOwner && currentModel.finish_infos?.length" class="mb-2 space-y-1">
                    <ModelDetialPurchaseInfoFinishInfoLinkSelect
                        :purchase-info-id="purchaseInfo.id"
                        :linked-finish-info-id="purchaseInfo.finishInfoId ?? null"
                        :finish-infos="currentModel.finish_infos"
                        @linked="(finishInfo) => onFinishInfoLinked(purchaseInfo.id, finishInfo)"
                    />
                    <p v-if="!linkedFinishLabel(purchaseInfo)" class="text-xs text-acent-300">尚未對應完成資訊，上架時沒有實拍照就不會顯示完成照</p>
                </div>
                <p v-else-if="linkedFinishLabel(purchaseInfo)" class="mb-2 text-sm text-olive-300">
                    <UIcon name="i-heroicons-flag-20-solid" /> 已完成：{{ linkedFinishLabel(purchaseInfo) }}
                </p>
                <UButton class="mr-5" label="修改" color="primary" @click="openUpdatePanel(purchaseInfo)" />
                <UButton v-if="purchaseInfo.amount > 1" class="mr-5" label="拆分" color="primary" variant="outline" @click="openSplitPanel(purchaseInfo)" />
                <UButton label="刪除" color="red" variant="outline" @click="fetchDeletePurchaseInfo(purchaseInfo.id)" />
                <!-- 上架：限 owner；已有商品時改為編輯（不論商品狀態），沒有商品時只有可上架的狀態才顯示 -->
                <div v-if="isOwner && (getListing(purchaseInfo.id) || canListPurchaseInfo(purchaseInfo))" class="mt-3 flex flex-wrap items-center gap-2 border-t border-steel-500/30 pt-3">
                    <template v-if="getListing(purchaseInfo.id)">
                        <UBadge :color="getListingStatusBadgeColor(getListing(purchaseInfo.id)!.status)" variant="solid" size="xs">商品{{ ListingStatus[getListing(purchaseInfo.id)!.status] }}</UBadge>
                        <UButton size="xs" label="編輯商品" color="primary" icon="i-heroicons-pencil-square" @click="openListingForm(purchaseInfo, getListing(purchaseInfo.id))" />
                        <UButton v-if="getSellableQuantity(getListing(purchaseInfo.id)!) > 0" size="xs" label="賣出商品" color="primary" variant="outline" icon="i-heroicons-banknotes" @click="openSell(getListing(purchaseInfo.id)!)" />
                    </template>
                    <UButton v-else size="xs" label="上架" color="primary" icon="i-heroicons-building-storefront" @click="openListingForm(purchaseInfo)" />
                </div>
            </UCard>
        </div>
        <div>
            <UButton label="新增購買資訊" color="primary" @click="showAddPurchaseInfoPanel = !showAddPurchaseInfoPanel" />
            <FormModal v-model="showAddPurchaseInfoPanel" :dirty="isAddDirty">
            <div class="p-4">
                <MyFormGroup label="狀態">
                    <ModelStatusSelect v-model="createPurchaseInfo.status" />
                </MyFormGroup>
                <MyFormGroup label="購買平台">
                    <MySelect v-model="createPurchaseInfo.e_commerce_name" :options="ecommerceOptions" placeholder="選擇購買平台" />
                </MyFormGroup>
                <MyFormGroup label="購買價格">
                    <div class="flex gap-2">
                        <MyInput type="number" placeholder="購買價格" v-model="createPurchaseInfo.price" />
                        <MySelect color="primary" v-model="createPurchaseInfo.currency" :options="currencyOptions"
                            placeholder="選擇幣種" />
                        <MyInput type="number" class="w-20" placeholder="購買數量" v-model="createPurchaseInfo.amount" />
                        <MyInput v-if="createPurchaseInfo.currency === Currency.RMB" type="number"
                            placeholder="匯率(留空使用預設匯率)" v-model="createPurchaseInfo.exchangeRate" />
                    </div>
                </MyFormGroup>
                <MyFormGroup label="賣出價格">
                    <div class="flex gap-2">
                        <MyInput type="number" placeholder="賣出價格" v-model="createPurchaseInfo.sellingPrice" />
                        <MySelect color="primary" v-model="createPurchaseInfo.sellingCurrency" :options="currencyOptions"
                            placeholder="選擇幣種" />
                        <MyInput v-if="createPurchaseInfo.sellingCurrency === Currency.RMB" type="number"
                            placeholder="匯率(留空使用預設匯率)" v-model="createPurchaseInfo.sellingExchangeRate" />
                    </div>
                </MyFormGroup>
                <MyFormGroup label="購買商家">
                    <MyInput placeholder="購買商家" v-model="createPurchaseInfo.shop_name" />
                </MyFormGroup>
                <MyFormGroup label="購買日期">
                    <VDatePicker v-model="createPurchaseInfo.purchase_date" />
                    <TimeFormator v-if="createPurchaseInfo.purchase_date" :date="createPurchaseInfo.purchase_date" />
                </MyFormGroup>
                <MyFormGroup label="賣出日期">
                    <VDatePicker v-model="createPurchaseInfo.sellingDate" />
                    <TimeFormator v-if="createPurchaseInfo.sellingDate" :date="createPurchaseInfo.sellingDate" />
                </MyFormGroup>
                <UButton class="mr-5" label="確認" color="primary" @click="fetchAddModelPurchaseInfo" />
            </div>
            </FormModal>
            <FormModal v-model="showSplitPanel" :dirty="isSplitDirty">
            <div class="p-4" v-if="splitTarget">
                <p class="mb-2">從數量 {{ splitTarget.amount }} 的紀錄拆出一筆新紀錄，其他欄位沿用原紀錄</p>
                <MyFormGroup label="拆出數量">
                    <MyInput type="number" placeholder="拆出數量" v-model="splitForm.amount" />
                </MyFormGroup>
                <MyFormGroup label="新紀錄狀態">
                    <ModelStatusSelect v-model="splitForm.status" />
                </MyFormGroup>
                <p v-if="splitForm.status === splitTarget.status" class="mb-2 text-sm text-acent-500">新紀錄狀態需與原紀錄不同</p>
                <UButton label="確認拆分" color="primary" :disabled="!isValidSplit(splitTarget, Number(splitForm.amount), splitForm.status)" @click="fetchSplitPurchaseInfo" />
            </div>
            </FormModal>
        </div>
    </section>
    <ShopListingFormModal
        v-if="listingFormSource"
        v-model="showListingForm"
        :source="listingFormSource"
        @saved="onListingSaved"
        @finish-info-linked="(finishInfo) => onFinishInfoLinked(listingFormSource!.purchaseInfo.id, finishInfo)"
    />
    <ShopSellListingModal v-if="sellTarget" v-model="showSell" :listing="sellTarget" @sold="onSold" />
    <ModelDetialPurchaseInfoUpdateModal
        :is-open="showUpdatePurchaseInfoPanel"
        :update-purchase-info="updatePurchaseInfo"
        :origin-purchase-info="originUpdatePurchaseInfo"
        @update="fetchUpdate"
        @close="resetData"
    />
</template>

<script setup lang="ts">
import useMyModelsAPI from "~/composables/api/useMyModelsAPI"
import { Ecommerce, Currency, ModelStatus, type Model } from "~/types/model"
import { useMyModelStore } from '~/store/useMyModelStore';
import { type PurchaseInfo, type CreatePurchaseInfoRequest, type SplitPurchaseInfoRequest } from "~/types/purchaseInfo";
import { getStatusLabel, isValidSplit } from "~/utils/modelStatus";
import { replaceItemById } from "~/utils/replaceItemById";
import { getSellableQuantity, getSellingChannelLabel } from "~/utils/shopSale";
import useMyToast from "~/composables/useMyToast";
import useShopAPI from "~/composables/api/useShopAPI";
import { ListingStatus, type Listing, type ListingFormSource } from "~/types/shop";
const props = defineProps<{
    currentModel:Model
}>()

//上架：只有 owner 會抓這款模型的商品（含已下架、已售完），一筆購買紀錄最多一個商品
const { isOwner } = useOwner()
const { getAdminListings } = useShopAPI()
const listings = ref<Listing[]>([])
const showListingForm = ref(false)
const listingFormSource = ref<ListingFormSource>()
watch(() => [isOwner.value, props.currentModel?.id] as const, async ([owner, modelId]) => {
    listings.value = owner && modelId ? await getAdminListings(modelId) : []
}, { immediate: true })
//這筆購買紀錄對應的完成資訊名稱，沒對應回傳空字串
function linkedFinishLabel(purchaseInfo: PurchaseInfo) {
    const linked = getLinkedFinishInfo(props.currentModel?.finish_infos ?? [], purchaseInfo.finishInfoId)
    return linked ? getFinishInfoLabel(linked.finishInfo, linked.index) : ''
}
//從購買紀錄改對應後同步本地的購買紀錄與它的商品（商品沒實拍照時改用新的完成照）
function onFinishInfoLinked(purchaseInfoId: number, finishInfo: { id: number, gallery: string[] } | null) {
    const purchaseInfo = props.currentModel.purchase_infos?.find(info => info.id === purchaseInfoId)
    if (purchaseInfo) purchaseInfo.finishInfoId = finishInfo?.id ?? null
    const listing = getListing(purchaseInfoId)
    if (listing) listing.purchaseInfo.finishInfo = finishInfo
}
//賣出商品：成功後同步商品與這款模型的購買紀錄（原紀錄與拆出的已賣出紀錄）
const { sellTarget, showSell, openSell, onSold } = useSellListing({
    getListings: () => listings.value,
    getPurchaseInfos: () => props.currentModel.purchase_infos,
})
function getListing(purchaseInfoId: number) {
    return listings.value.find(listing => listing.purchaseInfoId === purchaseInfoId)
}
function openListingForm(purchaseInfo: PurchaseInfo, listing?: Listing) {
    listingFormSource.value = { model: props.currentModel, purchaseInfo, listing }
    showListingForm.value = true
}
function onListingSaved(listing: Listing) {
    if (getListing(listing.purchaseInfoId)) replaceItemById(listings.value, listing)
    else listings.value.unshift(listing)
}
const { sendToast } = useMyToast()
const { setLoadingState } = useMyModelStore()
const { updateMyModelPurchaseInfo, addMyModelPurchaseInfo, deleteMyModelPurchaseInfo, splitMyModelPurchaseInfo } = useMyModelsAPI()
const { getProfit, profitText, profitClass } = useProfit()
const { toTWD } = useExchange()
const showAddPurchaseInfoPanel = ref(false)
const showUpdatePurchaseInfoPanel = ref(false)
const createPurchaseInfo = ref<CreatePurchaseInfoRequest>({
    status: ModelStatus.未入庫,
    e_commerce_name: Ecommerce.淘寶,
    currency: Currency.RMB,
    price: 0,
    exchangeRate: null,
    sellingPrice:0,
    sellingCurrency: Currency.TW,
    sellingExchangeRate: null,
    amount:1
})
const showSplitPanel = ref(false)
const splitTarget = ref<PurchaseInfo>()
const splitForm = ref<SplitPurchaseInfoRequest>({ amount: 1, status: ModelStatus.已賣出 })
//有修改時點外面不會關閉，改為確認是否放棄（FormModal）
const { isDirty: isAddDirty, markClean: markAddClean } = useFormDirty(() => createPurchaseInfo.value)
const { isDirty: isSplitDirty, markClean: markSplitClean } = useFormDirty(() => splitForm.value)
watch(showAddPurchaseInfoPanel, (open) => { if (open) markAddClean() })
watch(showSplitPanel, (open) => { if (open) markSplitClean() })
const updatePurchaseInfo = ref<PurchaseInfo>()
const originUpdatePurchaseInfo = ref<PurchaseInfo>()
const ecommerceOptions = Object.values(Ecommerce)
const currencyOptions = [Currency.RMB, Currency.TW]

async function openUpdatePanel(purchaseInfo: PurchaseInfo) {
    showUpdatePurchaseInfoPanel.value = true
    updatePurchaseInfo.value = purchaseInfo
    originUpdatePurchaseInfo.value = {...purchaseInfo} //舊的保留給取消用
}
async function fetchUpdate() {
    setLoadingState(true)
    const purchaseInfo = await updateMyModelPurchaseInfo(updatePurchaseInfo.value?.id!, updatePurchaseInfo.value!)
    //失敗（例如欄位檢查不通過）時錯誤訊息由 API 層 toast，面板保持開啟可修正後重試
    if (!purchaseInfo) return setLoadingState(false)
    replaceItemById(props.currentModel?.purchase_infos, purchaseInfo)
    setLoadingState(false)
    showUpdatePurchaseInfoPanel.value = false
    sendToast({
        title: '修改成功',
        icon: "i-heroicons-information-circle",
        color: "green",
        description: `對id為:${purchaseInfo.id}的購買訊息修改成功`
    })
}

async function fetchAddModelPurchaseInfo() {
    setLoadingState(true)
    const purchaseInfo = await addMyModelPurchaseInfo(props.currentModel.id, createPurchaseInfo.value)
    if (!purchaseInfo) return setLoadingState(false) //失敗時錯誤訊息由 API 層 toast
    //為該Model添加購買資訊
    props.currentModel?.purchase_infos?.push(purchaseInfo)
    sendToast({
        title: '新增成功',
        icon: "i-heroicons-information-circle",
        color: "green",
        description: `新增購買資訊成功`
    })
    setLoadingState(false)
    showAddPurchaseInfoPanel.value = false
}
async function fetchDeletePurchaseInfo(purchaseInfoId:number){
    setLoadingState(true)
    const deleteData = await deleteMyModelPurchaseInfo(purchaseInfoId)
    //失敗（例如已上架被擋下）時錯誤訊息由 API 層 toast
    if (!deleteData) return setLoadingState(false)
    const deleteIndex = props.currentModel?.purchase_infos?.findIndex((info:PurchaseInfo)=> info.id === deleteData.id)
    if(deleteIndex!>=0) props.currentModel?.purchase_infos?.splice(deleteIndex!,1)
    sendToast({
        title: '刪除成功',
        icon: "i-heroicons-information-circle",
        color: "green",
        description: `刪除Id : ${deleteData.id} 的購買資訊`
    })
    setLoadingState(false)
}
function openSplitPanel(purchaseInfo: PurchaseInfo) {
    splitTarget.value = purchaseInfo
    //新狀態必須與原紀錄不同，預設拆成已賣出；原紀錄本身已賣出時由使用者另選
    splitForm.value = { amount: 1, status: ModelStatus.已賣出 }
    showSplitPanel.value = true
}
async function fetchSplitPurchaseInfo() {
    setLoadingState(true)
    try {
        const { origin, created } = await splitMyModelPurchaseInfo(splitTarget.value!.id, {
            amount: Number(splitForm.value.amount),
            status: splitForm.value.status
        })
        replaceItemById(props.currentModel?.purchase_infos, origin)
        props.currentModel?.purchase_infos?.push(created)
        showSplitPanel.value = false
        sendToast({
            title: '拆分成功',
            icon: "i-heroicons-information-circle",
            color: "green",
            description: `拆出 ${created.amount} 件為「${getStatusLabel(created.status)}」`
        })
    } catch {
        sendToast({
            title: 'error',
            description: '拆分購買資訊失敗，請確認數量後再試'
        })
    } finally {
        setLoadingState(false)
    }
}
function resetData() {
    showUpdatePurchaseInfoPanel.value = false
    replaceItemById(props.currentModel?.purchase_infos, originUpdatePurchaseInfo.value!)
}
</script>