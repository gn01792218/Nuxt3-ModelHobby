<template>
    <fieldset class="mb-4">
        <legend class="mb-1 text-sm font-medium">對應購買紀錄（可多選；上架時用這筆完成資訊的照片）</legend>
        <p v-if="!purchaseInfos.length" class="text-xs text-steel-500">這款模型還沒有購買紀錄</p>
        <div v-else class="space-y-1">
            <UCheckbox
                v-for="option in options"
                :key="option.id"
                :model-value="modelValue.includes(option.id)"
                :label="option.label"
                :help="option.help"
                @update:model-value="(checked: boolean) => toggle(option.id, checked)"
            />
        </div>
    </fieldset>
</template>

<script setup lang="ts">
import type { ModelFinishInfo } from "~/types/finishInfo"
import type { PurchaseInfo } from "~/types/purchaseInfo"
import { getStatusLabel } from "~/utils/modelStatus"
import { getLinkedFinishInfo, getFinishInfoLabel } from "~/utils/finishInfo"

// 完成資訊表單的「對應購買紀錄」：一對多，可勾選多筆；已對應其他完成資訊的也能勾，存檔後改對應到這筆
const props = defineProps<{
    purchaseInfos: PurchaseInfo[]
    finishInfos: Pick<ModelFinishInfo, 'id' | 'title'>[]
    currentFinishInfoId?: number | null //編輯時傳入，用來判斷購買紀錄是否對應其他完成資訊
}>()
const modelValue = defineModel<number[]>({ default: () => [] })

const { formateDateYYYYMM } = useDate()
const options = computed(() => props.purchaseInfos.map(info => {
    const linked = info.finishInfoId !== props.currentFinishInfoId ? getLinkedFinishInfo(props.finishInfos, info.finishInfoId) : null
    return {
        id: info.id,
        label: `#${info.id}｜${getStatusLabel(info.status)}｜${info.amount} 件${info.purchase_date ? `｜購買於 ${formateDateYYYYMM(info.purchase_date, '-')}` : ''}`,
        help: linked ? `目前對應「${getFinishInfoLabel(linked.finishInfo, linked.index)}」，勾選後改對應到這筆` : undefined,
    }
}))

function toggle(id: number, checked: boolean) {
    modelValue.value = checked ? [...modelValue.value, id] : modelValue.value.filter(item => item !== id)
}
</script>
