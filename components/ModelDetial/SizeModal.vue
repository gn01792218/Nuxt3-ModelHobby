<template>
    <FormModal v-model="isOpen" size="sm" :title="currentModel.size ? '修改尺寸' : '填寫尺寸'" :subtitle="currentModel.name_zh" submit-label="儲存" :dirty="isDirty" :busy="submitting" @submit="submit">
        <ModelFormSizeFields :form="form" />
        <template #footer-start>
            <UButton label="重置" icon="i-heroicons-arrow-path" color="gray" variant="ghost" :disabled="!isDirty || submitting" @click="resetForm" />
        </template>
    </FormModal>
</template>

<script setup lang="ts">
import useMyModelsAPI from '~/composables/api/useMyModelsAPI'
import { type Model, type ModelSize, SizeUnit } from '~/types/model'
import { useMyModelStore } from '~/store/useMyModelStore'

const props = defineProps<{ currentModel: Model }>()
const isOpen = defineModel<boolean>({ default: false })

const { setLoadingState } = useMyModelStore()
const { updateMyModelsSize, addMyModelsSize } = useMyModelsAPI()

const form = ref<ModelSize>(buildForm())
function buildForm(): ModelSize {
    return { ...(props.currentModel.size ?? { unit: SizeUnit.MM, length: 0, width: 0, height: 0 }) }
}

const { isDirty, markClean } = useFormDirty(() => form.value)
function resetForm() {
    form.value = buildForm()
    markClean()
}
watch(isOpen, (open) => { if (open) resetForm() })

const { submitting, submit } = useSubmitting(save)
// 失敗時 API 回傳 null（錯誤訊息已跳出），彈窗維持開啟讓使用者修正
async function save() {
    setLoadingState(true)
    const { id, size } = props.currentModel
    const saved = await (size ? updateMyModelsSize(id, form.value) : addMyModelsSize(id, form.value))
    setLoadingState(false)
    if (!saved) return
    props.currentModel.size = saved
    isOpen.value = false
}
</script>
