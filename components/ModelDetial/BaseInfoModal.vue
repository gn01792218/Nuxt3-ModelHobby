<template>
    <FormModal v-model="isOpen" title="修改基本資料" :subtitle="currentModel.name_zh" submit-label="儲存修改" :dirty="isDirty" :busy="submitting" :submit-disabled="compressing" @submit="submit">
        <ModelFormBaseFields :form="form" />
        <ModelFormCoverField v-model="coverFile" v-model:compressing="compressing" :current-src="getModelMainImagePublicUrl(currentModel.main_img ?? '')" />
        <FormSection title="YouTube 影片" hint="展示頁上方的影片區，例如開箱、介紹" :columns="1">
            <VideoLinksInput v-model="form.videos" />
        </FormSection>
        <template #footer-start>
            <UButton label="重置" icon="i-heroicons-arrow-path" color="gray" variant="ghost" :disabled="!isDirty || submitting" @click="resetForm" />
        </template>
    </FormModal>
</template>

<script setup lang="ts">
import useMyModelsAPI from '~/composables/api/useMyModelsAPI'
import type { Model } from '~/types/model'
import { StorageBucket } from '~/types/storage'
import { useMyModelStore } from '~/store/useMyModelStore'

const props = defineProps<{ currentModel: Model }>()
const isOpen = defineModel<boolean>({ default: false })

const { getModelMainImagePublicUrl } = useMyModelImg()
const { uploadMultipleImagesToS3, removeImageFromS3Storage } = useS3()
const { setLoadingState, updateMyModelData } = useMyModelStore()
const { updateMyModel } = useMyModelsAPI()
const { reloadAndFixModelOptions } = useModelOptions()
const { sendToast } = useMyToast()

const form = ref<Model>({ ...props.currentModel }) //複本，還沒儲存前不會改到畫面上的資料
const coverFile = ref<File | null>(null)
const compressing = ref(false)

const { isDirty, markClean } = useFormDirty(() => [form.value, coverFile.value])
function resetForm() {
    form.value = { ...props.currentModel }
    coverFile.value = null
    markClean()
}
watch(isOpen, (open) => { if (open) resetForm() })

const { submitting, submit } = useSubmitting(save)
async function save() {
    setLoadingState(true)
    const oldCover = props.currentModel.main_img
    let newCover: string | undefined
    if (coverFile.value) {
        try {
            [newCover] = await uploadMultipleImagesToS3([coverFile.value], {
                bucketName: StorageBucket.images,
                modelId: props.currentModel.id,
                fileNameTitle: 'model_main_img',
            })
            if (!newCover) throw new Error('請稍後再試')
        } catch (error) {
            setLoadingState(false)
            return sendToast({ title: '封面上傳失敗', description: (error as Error).message || '請稍後再試', color: 'red' })
        }
    }
    const updated = await updateMyModel(props.currentModel.id, { ...form.value, ...(newCover ? { main_img: newCover } : {}) })
    if (!updated) {
        //更新失敗（錯誤訊息已跳出）：刪掉這次新上傳的圖，彈窗與選的圖都保留，可以直接重試
        if (newCover) await removeImageFromS3Storage({ bucketName: StorageBucket.images, url: newCover })
        setLoadingState(false)
        //可能是品牌／比例／題材剛被改名或刪除：重新載入清單並把已不在清單的欄位換回預設
        return reloadAndFixModelOptions(form.value)
    }
    //R2 刪檔等 API 成功後才做：有換封面才刪舊圖
    if (newCover && oldCover && oldCover !== newCover) removeImageFromS3Storage({ bucketName: StorageBucket.images, url: oldCover })
    updateMyModelData(updated)
    isOpen.value = false
    setLoadingState(false)
}
</script>
