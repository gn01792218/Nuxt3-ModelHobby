<template>
    <FormModal
        v-model="isOpen"
        size="sm"
        title="拆分購買紀錄"
        :subtitle="`購買紀錄 #${source.id}，目前 ${getStatusLabel(source.status)} ${source.amount} 件`"
        description="拆出的件數會變成一筆新紀錄，其他欄位沿用原紀錄。"
        icon="i-heroicons-scissors"
        submit-label="確認拆分"
        :submit-disabled="!isValidSplit(source, Number(form.amount), form.status)"
        :dirty="isDirty"
        :busy="submitting"
        @submit="submit"
    >
        <FormSection>
            <MyFormGroup :label="`拆出數量（最多 ${source.amount - 1}）`">
                <MyInput v-model="form.amount" type="number" placeholder="拆出數量" />
            </MyFormGroup>
            <MyFormGroup label="新紀錄狀態" :error="form.status === source.status ? '需與原紀錄不同' : undefined">
                <ModelStatusSelect v-model="form.status" />
            </MyFormGroup>
        </FormSection>
    </FormModal>
</template>

<script setup lang="ts">
import useMyModelsAPI from '~/composables/api/useMyModelsAPI'
import { ModelStatus } from '~/types/model'
import type { PurchaseInfo, SplitPurchaseInfoRequest, SplitPurchaseInfoResponse } from '~/types/purchaseInfo'
import { useMyModelStore } from '~/store/useMyModelStore'
import { getStatusLabel, isValidSplit } from '~/utils/modelStatus'

const props = defineProps<{ source: PurchaseInfo }>()
const emit = defineEmits<{ split: [result: SplitPurchaseInfoResponse] }>()
const isOpen = defineModel<boolean>({ default: false })

const { setLoadingState } = useMyModelStore()
const { splitMyModelPurchaseInfo } = useMyModelsAPI()
const { sendToast } = useMyToast()

//新狀態必須與原紀錄不同，預設拆成已賣出；原紀錄本身已賣出時由使用者另選
const buildForm = (): SplitPurchaseInfoRequest => ({ amount: 1, status: ModelStatus.已賣出 })
const form = ref(buildForm())
const { isDirty, markClean } = useFormDirty(() => form.value)
watch(isOpen, (open) => {
    if (!open) return
    form.value = buildForm()
    markClean()
}, { immediate: true })

const { submitting, submit } = useSubmitting(save)
async function save() {
    setLoadingState(true)
    try {
        const result = await splitMyModelPurchaseInfo(props.source.id, { amount: Number(form.value.amount), status: form.value.status })
        //失敗時錯誤訊息由 API 層 toast，彈窗保持開啟可修正後重試
        if (!result) return
        emit('split', result)
        isOpen.value = false
        sendToast({ title: '拆分成功', description: `拆出 ${result.created.amount} 件為「${getStatusLabel(result.created.status)}」`, color: 'green', icon: 'i-heroicons-information-circle' })
    } finally {
        setLoadingState(false)
    }
}
</script>
