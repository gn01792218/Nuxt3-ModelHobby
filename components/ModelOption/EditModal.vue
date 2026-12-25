<template>
    <FormModal
        v-model="isOpen"
        :title="option ? `修改${label}名稱` : `新增${label}`"
        :icon="option ? undefined : 'i-heroicons-plus'"
        size="sm"
        :description="description"
        :error="error"
        :busy="submitting"
        :dirty="isDirty"
        @submit="submit"
    >
        <FormSection :columns="1">
            <MyFormGroup :label="`${label}名稱`" required>
                <MyInput v-model="name" :placeholder="placeholder" :maxlength="MODEL_OPTION_NAME_MAX_LENGTH" />
            </MyFormGroup>
        </FormSection>
    </FormModal>
</template>

<script setup lang="ts">
import useModelOptionAPI from '~/composables/api/useModelOptionAPI'
import { useMyModelStore } from '~/store/useMyModelStore'
import { MODEL_OPTION_LABELS, MODEL_OPTION_NAME_MAX_LENGTH, normalizeModelOptionName, renameOptionInModels, type ModelOptionAdminData, type ModelOptionKind } from '~/utils/modelOption'

// 新增或修改品牌／比例／題材名稱（後台設定頁與模型表單的快速新增共用）；option 有值為改名
// 成功後更新全站的下拉選單清單，改名時一併更新已載入的模型，再 emit saved（帶新名稱與更新後的後台清單）
// selectExisting：新增時先重新取得清單，已有同名（例如在別的裝置剛新增）就不送出、直接當作選取，saved 的後台清單為 null
const props = defineProps<{
    kind: ModelOptionKind
    option?: { id: number, name: string, usageCount: number } | null
    selectExisting?: boolean
}>()
const emit = defineEmits<{ saved: [name: string, data: ModelOptionAdminData | null] }>()
const isOpen = defineModel<boolean>({ default: false })

const { createModelOption, renameModelOption } = useModelOptionAPI()
const { setFromAdminData, refreshModelOptions, optionsOf } = useModelOptions()
const store = useMyModelStore()
const { sendToast } = useMyToast()

const name = ref('')
const error = ref('')
const label = computed(() => MODEL_OPTION_LABELS[props.kind])
const PLACEHOLDERS: Record<ModelOptionKind, string> = {
    brand: '例如：田宮_Tamiya（中文_英文）',
    scale: '例如：1:35',
    theme: '例如：二戰',
}
const placeholder = computed(() => PLACEHOLDERS[props.kind])
const description = computed(() => {
    if (props.option?.usageCount) return `有 ${props.option.usageCount} 筆模型使用這個${label.value}，改名後會一併更新。`
    return props.kind === 'scale' ? '比例請寫成「1:數字」。' : undefined
})

const { isDirty, markClean } = useFormDirty(() => name.value)
watch(isOpen, (open) => {
    if (!open) return
    name.value = props.option?.name ?? ''
    error.value = ''
    markClean()
}, { immediate: true })

const { submitting, submit } = useSubmitting(async () => {
    const result = normalizeModelOptionName(props.kind, name.value)
    if (result.error !== undefined) {
        error.value = result.error
        return
    }
    error.value = ''
    const original = props.option
    if (!original && props.selectExisting) {
        await refreshModelOptions()
        if (optionsOf(props.kind).includes(result.name)) {
            sendToast({ title: `已有${label.value}「${result.name}」，直接選取`, color: 'green', icon: 'i-heroicons-information-circle' })
            emit('saved', result.name, null)
            isOpen.value = false
            return
        }
    }
    const data = original ? await renameModelOption(original.id, result.name) : await createModelOption(props.kind, result.name)
    if (!data) return
    setFromAdminData(data)
    if (original && original.name !== result.name) renameOptionInModels(store.allModelList, props.kind, original.name, result.name)
    sendToast({ title: original ? `已將${label.value}改為「${result.name}」` : `已新增${label.value}「${result.name}」`, color: 'green', icon: 'i-heroicons-information-circle' })
    emit('saved', result.name, data)
    isOpen.value = false
})
</script>
