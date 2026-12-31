<template>
    <section>
        <SectionTitle :title="`購買紀錄（${purchaseInfos.length}）`" icon="i-heroicons-shopping-cart">
            <template #actions>
                <UButton label="新增" icon="i-heroicons-plus" color="primary" aria-label="新增購買紀錄" @click="openEdit(null)" />
            </template>
        </SectionTitle>
        <p v-if="!purchaseInfos.length" class="py-8 text-center text-steel-300">還沒有購買紀錄</p>
        <ul v-else class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            <ModelDetialPurchaseInfoCard
                v-for="purchaseInfo in purchaseInfos"
                :key="purchaseInfo.id"
                :purchase-info="purchaseInfo"
                :finish-infos="currentModel.finish_infos ?? []"
                :listing="getListing(purchaseInfo.id)"
                @edit="openEdit(purchaseInfo)"
                @add-extra-cost="openExtraCostAdd(purchaseInfo)"
                @split="openSplit(purchaseInfo)"
                @delete="openDelete(purchaseInfo)"
                @edit-listing="openListingForm(purchaseInfo, getListing(purchaseInfo.id))"
                @sell="openSell(getListing(purchaseInfo.id)!)"
                @finish-info-linked="(finishInfo) => onFinishInfoLinked(purchaseInfo.id, finishInfo)"
            />
        </ul>

        <ModelDetialPurchaseInfoEditModal v-model="showEdit" :model-id="currentModel.id" :source="editSource" @saved="(saved) => upsertItemsById(currentModel.purchase_infos, [saved])" />
        <ModelDetialPurchaseInfoExtraCostAddModal v-if="extraCostSource" v-model="showExtraCostAdd" :source="extraCostSource" @saved="(saved) => upsertItemsById(currentModel.purchase_infos, [saved])" />
        <ModelDetialPurchaseInfoSplitModal v-if="splitSource" v-model="showSplit" :source="splitSource" @split="({ origin, created }) => upsertItemsById(currentModel.purchase_infos, [origin, created])" />
        <ConfirmModal
            v-model="showDelete"
            :title="`刪除購買紀錄 #${deleteTarget?.id ?? ''}？`"
            :description="deleteTarget ? `${getStatusLabel(deleteTarget.status)} ${deleteTarget.amount} 件，刪除後無法復原。` : ''"
            confirm-label="刪除"
            danger
            :loading="deleting"
            @confirm="confirmDelete"
        />
        <ShopListingFormModal
            v-if="listingFormSource"
            v-model="showListingForm"
            :source="listingFormSource"
            @saved="onListingSaved"
            @finish-info-linked="(finishInfo) => onFinishInfoLinked(listingFormSource!.purchaseInfo.id, finishInfo)"
        />
        <ShopSellListingModal v-if="sellTarget" v-model="showSell" :listing="sellTarget" @sold="onSold" />
    </section>
</template>

<script setup lang="ts">
import useMyModelsAPI from "~/composables/api/useMyModelsAPI"
import useShopAPI from "~/composables/api/useShopAPI"
import type { Model } from "~/types/model"
import type { PurchaseInfo } from "~/types/purchaseInfo"
import type { LinkedFinishInfo, Listing, ListingFormSource } from "~/types/shop"
import { getStatusLabel } from "~/utils/modelStatus"
import { replaceItemById, upsertItemsById } from "~/utils/replaceItemById"

const props = defineProps<{
    currentModel: Model
}>()

const { sendToast } = useMyToast()
const { deleteMyModelPurchaseInfo } = useMyModelsAPI()
const purchaseInfos = computed(() => props.currentModel.purchase_infos ?? [])

//上架：只有 owner 會抓這款模型的商品（含已下架、已售完），一筆購買紀錄最多一個商品
const { isOwner } = useOwner()
const { getAdminListings } = useShopAPI()
const listings = ref<Listing[]>([])
const showListingForm = ref(false)
const listingFormSource = ref<ListingFormSource>()
watch(() => [isOwner.value, props.currentModel.id] as const, async ([owner, modelId]) => {
    listings.value = owner && modelId ? (await getAdminListings(modelId) ?? []) : []
}, { immediate: true })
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
//從購買紀錄改對應後同步本地的購買紀錄與它的商品（商品沒實拍照時改用新的完成照）
function onFinishInfoLinked(purchaseInfoId: number, finishInfo: LinkedFinishInfo | null) {
    const purchaseInfo = purchaseInfos.value.find(info => info.id === purchaseInfoId)
    if (purchaseInfo) purchaseInfo.finishInfoId = finishInfo?.id ?? null
    const listing = getListing(purchaseInfoId)
    if (listing) listing.purchaseInfo.finishInfo = finishInfo
}
//賣出商品：成功後同步商品與這款模型的購買紀錄（原紀錄與拆出的已賣出紀錄）
const { sellTarget, showSell, openSell, onSold } = useSellListing({
    getListings: () => listings.value,
    getPurchaseInfos: () => props.currentModel.purchase_infos,
})

//新增／修改（source 為 null 是新增）
const showEdit = ref(false)
const editSource = ref<PurchaseInfo | null>(null)
function openEdit(purchaseInfo: PurchaseInfo | null) {
    editSource.value = purchaseInfo
    showEdit.value = true
}
//卡片上的快捷按鈕：只補記一筆追加金額，不用打開完整的修改表單
const showExtraCostAdd = ref(false)
const extraCostSource = ref<PurchaseInfo | null>(null)
function openExtraCostAdd(purchaseInfo: PurchaseInfo) {
    extraCostSource.value = purchaseInfo
    showExtraCostAdd.value = true
}

const showSplit = ref(false)
const splitSource = ref<PurchaseInfo>()
function openSplit(purchaseInfo: PurchaseInfo) {
    splitSource.value = purchaseInfo
    showSplit.value = true
}

const showDelete = ref(false)
const deleteTarget = ref<PurchaseInfo>() //關閉動畫期間保留，標題才不會變空白
const deleting = ref(false)
function openDelete(purchaseInfo: PurchaseInfo) {
    deleteTarget.value = purchaseInfo
    showDelete.value = true
}
async function confirmDelete() {
    if (!deleteTarget.value) return
    deleting.value = true
    const deleted = await deleteMyModelPurchaseInfo(deleteTarget.value.id)
    deleting.value = false
    showDelete.value = false
    //失敗（例如已上架被擋下）時錯誤訊息由 API 層 toast
    if (!deleted) return
    const index = purchaseInfos.value.findIndex(info => info.id === deleted.id)
    if (index >= 0) props.currentModel.purchase_infos?.splice(index, 1)
    sendToast({ title: '已刪除購買紀錄', color: 'green', icon: 'i-heroicons-information-circle' })
}
</script>
