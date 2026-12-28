<template>
    <FormModal
        v-model="isOpen"
        title="新增追加金額"
        :subtitle="`購買紀錄 #${source.id}`"
        icon="i-heroicons-plus"
        size="sm"
        submit-label="新增"
        :error="error"
        :dirty="isDirty"
        :busy="submitting"
        @submit="submit"
    >
        <FormSection :columns="1">
            <ModelFormExtraCostRowFields :cost="form" date-label="追加金額的購買日期" autofocus />
        </FormSection>
        <p class="mt-3 text-sm text-steel-700 dark:text-steel-200">
            新增後單件成本 <UnitCostBreakdown :source="preview" />
        </p>
    </FormModal>
</template>

<script setup lang="ts">
import useMyModelsAPI from '~/composables/api/useMyModelsAPI'
import type { PurchaseExtraCost, PurchaseInfo } from '~/types/purchaseInfo'
import { useMyModelStore } from '~/store/useMyModelStore'
import { parsePurchaseInfoInput } from '~/utils/modelInput'
import { createEmptyExtraCost } from '~/utils/purchaseInfoForm'

// 從購買紀錄卡片快速補記一筆追加金額（例如後來加買的蝕刻片），不用打開完整的修改表單；送出時沿用原本的追加金額再加上這筆
const props = defineProps<{ source: PurchaseInfo }>()
const emit = defineEmits<{ saved: [purchaseInfo: PurchaseInfo] }>()
const isOpen = defineModel<boolean>({ default: false })

const { setLoadingState } = useMyModelStore()
const { updateMyModelPurchaseInfo } = useMyModelsAPI()
const { sendToast } = useMyToast()

const form = ref<PurchaseExtraCost>(createEmptyExtraCost())
const { isDirty, markClean } = useFormDirty(() => form.value)
watch(isOpen, (open) => {
    if (!open) return
    form.value = createEmptyExtraCost()
    markClean()
}, { immediate: true })

const extraCosts = computed(() => [...(props.source.extraCosts ?? []), form.value])
const preview = computed(() => ({ ...props.source, extraCosts: extraCosts.value }))
//名稱與金額都填了才檢查，避免一打開就顯示錯誤；送出時一定檢查
const touched = computed(() => !!form.value.name?.trim() || (form.value.price !== null && String(form.value.price).trim() !== ''))
const validationError = computed(() => parsePurchaseInfoInput({ extraCosts: extraCosts.value }, { partial: true }).error)
const error = computed(() => touched.value ? validationError.value : undefined)

const { submitting, submit } = useSubmitting(save)
async function save() {
    if (validationError.value) return sendToast({ title: '請確認欄位', description: validationError.value, color: 'red' })
    setLoadingState(true)
    const saved = await updateMyModelPurchaseInfo(props.source.id, { extraCosts: extraCosts.value })
    setLoadingState(false)
    if (!saved) return
    emit('saved', saved)
    sendToast({ title: `已新增追加金額「${form.value.name.trim()}」`, color: 'green', icon: 'i-heroicons-information-circle' })
    isOpen.value = false
}
</script>
