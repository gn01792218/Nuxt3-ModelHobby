<template>
    <FormModal v-slot="{ requestClose }" :model-value="isOpen" :dirty="isDirty" @cancel="$emit('close', originPurchaseInfo?.id)">
        <div class="p-4" v-if="editPurchaseInfo">
            <MyFormGroup label="狀態">
                <ModelStatusSelect v-model="editPurchaseInfo.status" />
            </MyFormGroup>
            <MyFormGroup label="購買平台">
                <MySelect v-model="editPurchaseInfo.e_commerce_name" :options="ecommerceOptions" placeholder="選擇購買平台" />
            </MyFormGroup>
            <MyFormGroup label="購買價格">
                <div class="flex gap-2">
                    <MyInput type="number" placeholder="購買價格" v-model="editPurchaseInfo.price" />
                    <MySelect color="primary" v-model="editPurchaseInfo.currency" :options="currencyOptions"
                        placeholder="選擇幣種" />
                    <MyInput type="number" class="w-20" placeholder="購買數量" v-model="editPurchaseInfo.amount" />
                    <MyInput v-if="editPurchaseInfo.currency === Currency.RMB" type="number"
                        placeholder="匯率(留空使用預設匯率)" v-model="editPurchaseInfo.exchangeRate" />
                </div>
            </MyFormGroup>
            <MyFormGroup label="賣出價格">
                <div class="flex gap-2">
                    <MyInput type="number" placeholder="賣出價格" v-model="editPurchaseInfo.sellingPrice" />
                    <MySelect color="primary" v-model="editPurchaseInfo.sellingCurrency" :options="currencyOptions"
                        placeholder="選擇幣種" />
                    <MyInput v-if="editPurchaseInfo.sellingCurrency === Currency.RMB" type="number"
                        placeholder="匯率(留空使用預設匯率)" v-model="editPurchaseInfo.sellingExchangeRate" />
                </div>
            </MyFormGroup>
            <MyFormGroup label="賣出通路">
                <div class="flex gap-2">
                    <MySelect v-model="editPurchaseInfo.sellingChannel" :options="sellingChannelOptions" option-attribute="label" value-attribute="value" />
                    <MyInput v-if="editPurchaseInfo.sellingChannel === SellingChannel.其他" class="flex-1"
                        :placeholder="`通路說明（選填，最多 ${SELLING_CHANNEL_NOTE_MAX_LENGTH} 字）`" v-model="editPurchaseInfo.sellingChannelNote" />
                </div>
            </MyFormGroup>
            <MyFormGroup label="購買商家">
                <MyInput placeholder="購買商家" v-model="editPurchaseInfo.shop_name" />
            </MyFormGroup>
            <MyFormGroup label="購買日期">
                <VDatePicker v-model="editPurchaseInfo.purchase_date" />
                <TimeFormator v-if="editPurchaseInfo.purchase_date" :date="editPurchaseInfo.purchase_date" />
            </MyFormGroup>
            <MyFormGroup label="賣出日期">
                <VDatePicker v-model="editPurchaseInfo.sellingDate" />
                <TimeFormator v-if="editPurchaseInfo.sellingDate" :date="editPurchaseInfo.sellingDate" />
            </MyFormGroup>
            <div class="ml-auto flex">
                <UButton class="block mr-5" label="確認修改" @click="$emit('update')" color="primary" />
                <UButton class="block" label="取消" @click="requestClose" color="secondary"
                    variant="outline" />
            </div>
        </div>
    </FormModal>
</template>

<script setup lang="ts">
import { Ecommerce, Currency } from "~/types/model"
import { type PurchaseInfo, SellingChannel } from '~/types/purchaseInfo'
import { SELLING_CHANNEL_NOTE_MAX_LENGTH } from '~/utils/modelInput'
import { SELLING_CHANNEL_OPTIONS } from '~/utils/shopSale'
const props = defineProps<{
    isOpen: boolean,
    updatePurchaseInfo: PurchaseInfo | undefined,
    originPurchaseInfo: PurchaseInfo | undefined
}>()
const isOpen = computed(() => props.isOpen)
const currencyOptions = [Currency.RMB, Currency.TW]
const ecommerceOptions = Object.values(Ecommerce)
//原生 select 無法用 null 當值，空字串代表未記錄（server 會轉成 null）
const sellingChannelOptions = [{ label: '未記錄', value: '' }, ...SELLING_CHANNEL_OPTIONS]
const editPurchaseInfo = computed<PurchaseInfo>(() => props.updatePurchaseInfo!)

//有修改時點外面不會關閉，改為確認是否放棄（FormModal）；放棄時父層用 originPurchaseInfo 還原
const { isDirty, markClean } = useFormDirty(() => props.updatePurchaseInfo)
watch(isOpen, (open) => { if (open) markClean() }, { immediate: true })
</script>