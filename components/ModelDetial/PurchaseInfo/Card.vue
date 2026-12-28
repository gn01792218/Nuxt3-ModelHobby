<template>
    <PanelCard tag="li" class="flex flex-col gap-4">
        <div class="flex flex-wrap items-center gap-2">
            <ModelStatusBadge :status="purchaseInfo.status" :amount="purchaseInfo.amount" />
            <UBadge v-if="listing" :color="getListingStatusBadgeColor(listing.status)" variant="solid" size="xs">商品{{ ListingStatus[listing.status] }}</UBadge>
            <span class="ml-auto text-xs text-steel-300">#{{ purchaseInfo.id }}</span>
        </div>

        <dl class="grid grid-cols-2 gap-x-4 gap-y-3">
            <InfoItem label="購買單價">
                <span class="font-bold">{{ formatPrice(purchaseInfo.price, purchaseInfo.currency) }}</span>
                <span v-if="purchaseInfo.currency !== Currency.TW" class="block text-xs text-steel-300">約 NT$ {{ Math.round(toTWD(purchaseInfo.currency, purchaseInfo.price, 1, purchaseInfo.exchangeRate)).toLocaleString('en-US') }}</span>
            </InfoItem>
            <InfoItem label="購買日期" :value="formatDateYYYYMMDD(purchaseInfo.purchase_date ?? '')" />
            <InfoItem label="購買平台" :value="purchaseInfo.e_commerce_name" />
            <InfoItem label="購買商家" :value="purchaseInfo.shop_name" />
            <template v-if="purchaseInfo.extraCosts?.length">
                <InfoItem label="追加金額（每件）" class="col-span-2">
                    <ul class="space-y-1">
                        <li v-for="cost in purchaseInfo.extraCosts" :key="cost.id" class="flex flex-wrap items-baseline gap-x-2">
                            <span>{{ cost.name }}</span>
                            <span class="font-bold">{{ formatPrice(Number(cost.price) || 0, cost.currency) }}</span>
                            <span v-if="cost.date" class="text-xs text-steel-300">{{ formatDateYYYYMMDD(cost.date) }}</span>
                        </li>
                    </ul>
                </InfoItem>
                <InfoItem label="購買成本（單價＋追加金額）" class="col-span-2">
                    <span class="font-bold">約 NT$ {{ Math.round(unitCostTWD).toLocaleString('en-US') }} / 件</span>
                    <span v-if="purchaseInfo.amount > 1" class="block text-xs text-steel-300">{{ purchaseInfo.amount }} 件共約 NT$ {{ Math.round(unitCostTWD * purchaseInfo.amount).toLocaleString('en-US') }}</span>
                </InfoItem>
            </template>
        </dl>

        <!-- 還沒賣出也沒填過賣出資料時不顯示，卡片只留有用的內容 -->
        <dl v-if="hasSellingInfo" class="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-steel-500/30 pt-3">
            <InfoItem label="賣出單價">
                <template v-if="purchaseInfo.sellingPrice">
                    <span class="font-bold">{{ formatPrice(purchaseInfo.sellingPrice, purchaseInfo.sellingCurrency) }}</span>
                    <span v-if="profit !== null" class="block text-xs text-steel-300">毛利 <span :class="profitClass(profit)">{{ profitText(profit) }}</span></span>
                </template>
                <template v-else>未填</template>
            </InfoItem>
            <InfoItem label="賣出日期" :value="formatDateYYYYMMDD(purchaseInfo.sellingDate ?? '')" />
            <InfoItem label="賣出通路" class="col-span-2" :value="getSellingChannelLabel(purchaseInfo.sellingChannel, purchaseInfo.sellingChannelNote) ?? '未記錄'" />
        </dl>

        <dl v-if="purchaseInfo.note" class="border-t border-steel-500/30 pt-3">
            <InfoItem label="備註">
                <ExpandableContent :collapsed-rem="6">
                    <p class="whitespace-pre-line">{{ purchaseInfo.note }}</p>
                </ExpandableContent>
            </InfoItem>
        </dl>

        <!-- owner 可直接在這裡改對應的完成資訊；沒對應時提醒（上架時沒有實拍照就不會顯示完成照） -->
        <div v-if="isOwner && finishInfos.length" class="space-y-1 border-t border-steel-500/30 pt-3">
            <ModelDetialPurchaseInfoFinishInfoLinkSelect
                :purchase-info-id="purchaseInfo.id"
                :linked-finish-info-id="purchaseInfo.finishInfoId ?? null"
                :finish-infos="finishInfos"
                @linked="(finishInfo) => emit('finishInfoLinked', finishInfo)"
            />
            <p v-if="!getLinkedFinishInfo(finishInfos, purchaseInfo.finishInfoId)" class="text-xs text-acent-300">尚未對應完成資訊，上架時沒有實拍照就不會顯示完成照</p>
        </div>

        <div class="mt-auto space-y-2 border-t border-steel-500/30 pt-3">
            <!-- 上架：限 owner；已有商品時改為編輯（不論商品狀態），沒有商品時只有可上架的狀態才顯示 -->
            <div v-if="isOwner && (listing || canListPurchaseInfo(purchaseInfo))" class="flex flex-wrap gap-2">
                <template v-if="listing">
                    <UButton size="sm" label="編輯商品" color="primary" icon="i-heroicons-building-storefront" @click="emit('editListing')" />
                    <UButton v-if="getSellableQuantity(listing) > 0" size="sm" label="賣出商品" color="white" icon="i-heroicons-banknotes" @click="emit('sell')" />
                </template>
                <UButton v-else size="sm" label="上架" color="primary" icon="i-heroicons-building-storefront" @click="emit('editListing')" />
            </div>
            <div class="flex flex-wrap gap-2">
                <UButton size="sm" label="修改" color="white" icon="i-heroicons-pencil-square" @click="emit('edit')" />
                <UButton v-if="purchaseInfo.amount > 1" size="sm" label="拆分" color="white" icon="i-heroicons-scissors" @click="emit('split')" />
                <UButton size="sm" label="刪除" color="red" icon="i-heroicons-trash" class="ml-auto" @click="emit('delete')" />
            </div>
        </div>
    </PanelCard>
</template>

<script setup lang="ts">
import type { ModelFinishInfo } from '~/types/finishInfo'
import { Currency, ModelStatus } from '~/types/model'
import type { PurchaseInfo } from '~/types/purchaseInfo'
import { ListingStatus, type Listing } from '~/types/shop'
import { getSellableQuantity, getSellingChannelLabel } from '~/utils/shopSale'

// 模型詳細頁的單筆購買紀錄卡片：只負責顯示與發出操作事件，資料異動由父層處理
const props = defineProps<{
    purchaseInfo: PurchaseInfo
    finishInfos: ModelFinishInfo[]
    listing?: Listing
}>()
const emit = defineEmits<{
    edit: []
    split: []
    delete: []
    editListing: []
    sell: []
    finishInfoLinked: [finishInfo: { id: number, gallery: string[] } | null]
}>()

const { isOwner } = useOwner()
const { getProfit, getUnitCostTWD, profitText, profitClass } = useProfit()
const { toTWD } = useExchange()
const { formatDateYYYYMMDD } = useDate()

const profit = computed(() => getProfit(props.purchaseInfo))
const unitCostTWD = computed(() => getUnitCostTWD(props.purchaseInfo))
const hasSellingInfo = computed(() => {
    const { status, sellingPrice, sellingDate, sellingChannel } = props.purchaseInfo
    return status === ModelStatus.已賣出 || !!sellingPrice || !!sellingDate || !!sellingChannel
})
function formatPrice(price: number, currency: Currency) {
    return `${currency === Currency.TW ? 'NT$' : '人民幣'} ${price.toLocaleString('en-US')}`
}
</script>
