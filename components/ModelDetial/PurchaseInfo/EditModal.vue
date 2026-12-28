<template>
    <FormModal
        v-model="isOpen"
        :title="source ? '修改購買紀錄' : '新增購買紀錄'"
        :subtitle="source ? `購買紀錄 #${source.id}` : undefined"
        :icon="source ? undefined : 'i-heroicons-plus'"
        :submit-label="source ? '儲存修改' : '新增'"
        :dirty="isDirty"
        :busy="submitting"
        @submit="submit"
    >
        <ModelFormPurchaseFields :form="form" :show-selling-channel="!!source" />
    </FormModal>
</template>

<script setup lang="ts">
import useMyModelsAPI from '~/composables/api/useMyModelsAPI'
import type { PurchaseInfo, PurchaseInfoForm } from '~/types/purchaseInfo'
import { useMyModelStore } from '~/store/useMyModelStore'
import { createEmptyPurchaseInfoForm, toPurchaseInfoForm, withoutEmptyExtraCosts } from '~/utils/purchaseInfoForm'

// 新增／修改購買紀錄：source 有值為修改，null 為新增；編輯的是複本，取消不用還原，成功後由父層寫回本地資料
const props = defineProps<{
    modelId: number
    source: PurchaseInfo | null
}>()
const emit = defineEmits<{ saved: [purchaseInfo: PurchaseInfo] }>()
const isOpen = defineModel<boolean>({ default: false })

const { setLoadingState } = useMyModelStore()
const { addMyModelPurchaseInfo, updateMyModelPurchaseInfo } = useMyModelsAPI()
const { sendToast } = useMyToast()

const form = ref<PurchaseInfoForm>(createEmptyPurchaseInfoForm())
//有修改時點外面不會關閉，改為確認是否放棄（FormModal）
const { isDirty, markClean } = useFormDirty(() => form.value)
watch(isOpen, (open) => {
    if (!open) return
    form.value = props.source ? toPurchaseInfoForm(props.source) : createEmptyPurchaseInfoForm()
    markClean()
})

const { submitting, submit } = useSubmitting(save)
async function save() {
    setLoadingState(true)
    const payload = withoutEmptyExtraCosts(form.value)
    const saved = props.source
        ? await updateMyModelPurchaseInfo(props.source.id, payload)
        : await addMyModelPurchaseInfo(props.modelId, payload)
    setLoadingState(false)
    //失敗（例如欄位檢查不通過）時錯誤訊息由 API 層 toast，彈窗保持開啟可修正後重試
    if (!saved) return
    emit('saved', saved)
    sendToast({ title: props.source ? '已儲存購買紀錄' : '已新增購買紀錄', color: 'green', icon: 'i-heroicons-information-circle' })
    isOpen.value = false
}
</script>
