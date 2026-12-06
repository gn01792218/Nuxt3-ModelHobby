<template>
    <div class="flex flex-wrap items-center gap-2 text-sm">
        <span class="shrink-0">{{ label }}</span>
        <MySelect
            :key="renderKey"
            class="min-w-32 flex-1"
            :model-value="selected"
            :options="options"
            option-attribute="label"
            value-attribute="value"
            :disabled="saving"
            :aria-label="`購買紀錄 #${purchaseInfoId} 對應的完成資訊`"
            @update:model-value="save"
        />
    </div>
</template>

<script setup lang="ts">
import type { ModelFinishInfo } from "~/types/finishInfo"
import useMyModelsAPI from "~/composables/api/useMyModelsAPI"
import { getLinkableFinishInfos } from "~/utils/finishInfo"

// 從購買紀錄這一側選擇對應的完成資訊，選了就直接存（一對一，已對應其他購買紀錄的不能選）；成功後由呼叫端同步本地資料
const props = withDefaults(defineProps<{
    purchaseInfoId: number
    finishInfos: Pick<ModelFinishInfo, 'id' | 'title' | 'purchaseInfoId'>[] //同一款模型的完成資訊（需帶 purchaseInfoId）
    label?: string
}>(), { label: '對應完成資訊：' })
const emit = defineEmits<{ linked: [finishInfo: { id: number, gallery: string[] } | null] }>()

const NONE = 0 //原生 select 無法用 null 當值，0 代表不對應
const { linkPurchaseInfoFinishInfo } = useMyModelsAPI()
const { sendToast } = useMyToast()
const saving = ref(false)
const renderKey = ref(0)

const selected = computed(() => props.finishInfos.find(info => info.purchaseInfoId === props.purchaseInfoId)?.id ?? NONE)
const options = computed(() => [
    { value: NONE, label: '不對應' },
    ...getLinkableFinishInfos(props.finishInfos, props.purchaseInfoId).map(info => ({ value: info.id, label: info.label })),
])

async function save(value: number) {
    const finishInfoId = Number(value) || null
    if (finishInfoId === (selected.value || null)) return
    saving.value = true
    const result = await linkPurchaseInfoFinishInfo(props.purchaseInfoId, finishInfoId)
    saving.value = false
    if (!result) {
        renderKey.value++ //失敗時重繪，原生 select 才會退回原本的值
        return
    }
    emit('linked', result.finishInfo)
    sendToast({ title: finishInfoId ? '已對應完成資訊' : '已取消對應', color: 'green', icon: 'i-heroicons-information-circle' })
}
</script>
