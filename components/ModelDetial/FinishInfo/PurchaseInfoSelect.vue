<template>
    <MyFormGroup label="對應購買紀錄（上架時用這筆完成資訊的照片）">
        <MySelect v-model="selected" :options="options" option-attribute="label" value-attribute="value" />
        <p v-if="!linkable.length && !modelValue" class="mt-1 text-xs text-steel-500">這款模型的購買紀錄都已對應其他完成資訊</p>
    </MyFormGroup>
</template>

<script setup lang="ts">
import type { ModelFinishInfo } from "~/types/finishInfo"
import type { PurchaseInfo } from "~/types/purchaseInfo"
import { getStatusLabel } from "~/utils/modelStatus"
import { getLinkablePurchaseInfos } from "~/utils/finishInfo"

// 完成資訊表單的「對應購買紀錄」下拉：一對一，已被其他完成資訊對應的購買紀錄不能選；可不指定
const props = defineProps<{
    purchaseInfos: PurchaseInfo[]
    finishInfos: Pick<ModelFinishInfo, 'id' | 'purchaseInfoId'>[]
    currentFinishInfoId?: number | null //編輯時傳入，自己目前對應的購買紀錄仍可選
}>()
const modelValue = defineModel<number | null | undefined>()

const { formateDateYYYYMM } = useDate()
const NONE = 0 //原生 select 無法用 null 當值，0 代表不指定
const linkable = computed(() => getLinkablePurchaseInfos(props.purchaseInfos, props.finishInfos, props.currentFinishInfoId))
const options = computed(() => [
    { value: NONE, label: '不指定' },
    ...linkable.value.map(info => ({
        value: info.id,
        label: `#${info.id}｜${getStatusLabel(info.status)}｜${info.amount} 件${info.purchase_date ? `｜購買於 ${formateDateYYYYMM(info.purchase_date, '-')}` : ''}`,
    })),
])
const selected = computed({
    get: () => modelValue.value ?? NONE,
    set: (value: number) => { modelValue.value = value === NONE ? null : value },
})
</script>
