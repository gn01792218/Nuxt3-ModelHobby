<template>
    <FormSection title="購買">
        <MyFormGroup label="狀態">
            <ModelStatusSelect v-model="form.status" />
        </MyFormGroup>
        <MyFormGroup label="數量">
            <MyInput v-model="form.amount" type="number" placeholder="數量" />
        </MyFormGroup>
        <MyFormGroup label="購買單價">
            <MyInput v-model="form.price" type="number" placeholder="購買單價" />
            <ModelFormTwdHint :price="form.price" :currency="form.currency" :exchange-rate="form.exchangeRate" />
        </MyFormGroup>
        <MyFormGroup label="幣種">
            <MySelect v-model="form.currency" :options="CURRENCY_OPTIONS" option-attribute="label" value-attribute="value" />
        </MyFormGroup>
        <MyFormGroup v-if="form.currency === Currency.RMB" label="匯率" class="sm:col-span-full">
            <MyInput v-model="form.exchangeRate" type="number" placeholder="留空使用預設匯率" />
        </MyFormGroup>
        <MyFormGroup label="購買平台">
            <MySelect v-model="form.e_commerce_name" :options="ecommerceOptions" placeholder="選擇購買平台" />
        </MyFormGroup>
        <MyFormGroup label="購買商家">
            <MyInput v-model="form.shop_name" placeholder="購買商家" />
        </MyFormGroup>
        <MyFormGroup label="購買日期">
            <DateField v-model="form.purchase_date" label="購買日期" />
        </MyFormGroup>
        <MyFormGroup :label="`備註（選填，最多 ${PURCHASE_INFO_NOTE_MAX_LENGTH} 字）`" class="sm:col-span-full">
            <UTextarea v-model="form.note" :rows="2" autoresize :maxlength="PURCHASE_INFO_NOTE_MAX_LENGTH" placeholder="例如：盒損、附贈品、預購批次" />
        </MyFormGroup>
    </FormSection>
    <ModelFormExtraCostFields :form="form" />
    <FormSection title="賣出" hint="還沒賣出可以先不填">
        <MyFormGroup label="賣出單價">
            <MyInput v-model="form.sellingPrice" type="number" placeholder="賣出單價" />
            <ModelFormTwdHint :price="form.sellingPrice" :currency="form.sellingCurrency" :exchange-rate="form.sellingExchangeRate" />
        </MyFormGroup>
        <MyFormGroup label="幣種">
            <MySelect v-model="form.sellingCurrency" :options="CURRENCY_OPTIONS" option-attribute="label" value-attribute="value" />
        </MyFormGroup>
        <MyFormGroup v-if="form.sellingCurrency === Currency.RMB" label="匯率" class="sm:col-span-full">
            <MyInput v-model="form.sellingExchangeRate" type="number" placeholder="留空使用預設匯率" />
        </MyFormGroup>
        <template v-if="showSellingChannel">
            <MyFormGroup label="賣出通路">
                <MySelect v-model="form.sellingChannel" :options="sellingChannelOptions" option-attribute="label" value-attribute="value" />
            </MyFormGroup>
            <MyFormGroup v-if="form.sellingChannel === SellingChannel.其他" :label="`通路說明（選填，最多 ${SELLING_CHANNEL_NOTE_MAX_LENGTH} 字）`">
                <MyInput v-model="form.sellingChannelNote" placeholder="例如：露天、朋友轉讓" />
            </MyFormGroup>
        </template>
        <MyFormGroup label="賣出日期">
            <DateField v-model="form.sellingDate" label="賣出日期" />
        </MyFormGroup>
        <ModelFormSellingFeeFields :source="form" :quantity="Number(form.amount) || 1" :profit="profit" class="sm:col-span-full" />
        <MyFormGroup :label="`賣出備註（選填，最多 ${SELLING_NOTE_MAX_LENGTH} 字）`" class="sm:col-span-full">
            <UTextarea v-model="form.sellingNote" :rows="2" autoresize :maxlength="SELLING_NOTE_MAX_LENGTH" placeholder="例如：手續費細項、買家、對帳" />
        </MyFormGroup>
    </FormSection>
</template>

<script setup lang="ts">
import { Currency, Ecommerce } from '~/types/model'
import { type PurchaseInfo, type PurchaseInfoForm, SellingChannel } from '~/types/purchaseInfo'
import { PURCHASE_INFO_NOTE_MAX_LENGTH, SELLING_CHANNEL_NOTE_MAX_LENGTH, SELLING_NOTE_MAX_LENGTH } from '~/utils/modelInput'
import { SELLING_CHANNEL_OPTIONS } from '~/utils/shopSale'
import { CURRENCY_OPTIONS } from '~/utils/currency'

// 購買紀錄欄位（新增模型、新增／修改購買紀錄共用）；直接改傳入的 form，呼叫端要傳表單自己的複本
const props = defineProps<{
    form: PurchaseInfoForm
    showSellingChannel?: boolean //賣出通路只在修改既有紀錄時填
}>()

const ecommerceOptions = Object.values(Ecommerce)
//原生 select 無法用 null 當值，空字串代表未記錄（server 會轉成 null）
const sellingChannelOptions = [{ label: '未記錄', value: '' }, ...SELLING_CHANNEL_OPTIONS]

//賣出金額對帳單的毛利：跟購買紀錄卡片一樣算整筆（已扣手續費），成本或賣出價沒填時不顯示
const { getProfit } = useProfit()
const profit = computed(() => getProfit({ ...props.form, amount: Number(props.form.amount) || 1 } as PurchaseInfo, true))
</script>
