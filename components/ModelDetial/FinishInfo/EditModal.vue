<template>
    <FormModal
        v-model="isOpen"
        size="lg"
        :title="source ? '修改完成資訊' : '新增完成資訊'"
        :subtitle="source?.title || undefined"
        :icon="source ? undefined : 'i-heroicons-plus'"
        :submit-label="source ? '儲存修改' : '新增'"
        :submit-disabled="processList.compressing.value || galleryList.compressing.value"
        :dirty="isDirty"
        :busy="submitting"
        @cancel="cleanupDescriptionImgs(source?.description)"
        @submit="submit"
    >
        <FormSection title="作品">
            <MyFormGroup label="標題">
                <MyInput v-model="form.title" placeholder="例如塗裝名稱" />
            </MyFormGroup>
            <MyFormGroup label="完成日期">
                <DateField v-model="form.finished_date" label="完成日期" />
            </MyFormGroup>
            <ModelDetialFinishInfoAuthorField v-model:creator-id="form.creatorId" v-model:author-name="form.authorName" />
            <MyFormGroup label="描述" class="sm:col-span-full">
                <RichTextEditor v-model="form.description" :model-id="modelId" @image-uploaded="onDescriptionImageUploaded" />
            </MyFormGroup>
        </FormSection>
        <FormSection title="完成圖片" :columns="1">
            <WatermarkImageList :list="galleryList" />
        </FormSection>
        <FormSection title="製作圖片" :columns="1">
            <WatermarkImageList :list="processList" />
        </FormSection>
        <FormSection title="YouTube 影片" :columns="1">
            <VideoLinksInput v-model="form.videos" />
        </FormSection>
        <FormSection title="對應購買紀錄" hint="可多選；上架時用這筆完成資訊的照片" :columns="1">
            <ModelDetialFinishInfoPurchaseInfoSelect v-model="selectedPurchaseInfoIds" :purchase-infos="purchaseInfos" :finish-infos="finishInfos" :current-finish-info-id="source?.id" />
        </FormSection>
    </FormModal>
</template>

<script setup lang="ts">
import useMyModelsAPI from "~/composables/api/useMyModelsAPI"
import useWatermarkImageList, { uploadWatermarkImageLists, type WatermarkImageUploadResult } from "~/composables/useWatermarkImageList"
import type { ModelFinishInfo } from "~/types/finishInfo"
import type { PurchaseInfo } from "~/types/purchaseInfo"
import { StorageBucket } from "~/types/storage"
import { useMyModelStore } from '~/store/useMyModelStore'
import { getFinishInfoPurchaseInfoIds } from "~/utils/finishInfo"

// 新增／修改完成資訊：source 有值為修改，null 為新增；編輯的是複本，取消不用還原，成功後由父層寫回本地資料
const props = defineProps<{
    modelId: number
    source: ModelFinishInfo | null
    purchaseInfos: PurchaseInfo[]
    finishInfos: ModelFinishInfo[]
}>()
const emit = defineEmits<{ saved: [finishInfo: ModelFinishInfo, purchaseInfoIds: number[]] }>()
const isOpen = defineModel<boolean>({ default: false })

const { setLoadingState } = useMyModelStore()
const { addMyModelFinishInfo, updateMyModelFinishInfo } = useMyModelsAPI()
const { sendToast } = useMyToast()

type FinishInfoForm = { title: string, description: string, finished_date: Date | null, videos: string[], creatorId: number | null, authorName: string | null }
function buildForm(): FinishInfoForm {
    const { source } = props
    return {
        title: source?.title ?? '',
        description: source?.description ?? '',
        finished_date: source?.finished_date ?? null,
        videos: [...(source?.videos ?? [])],
        creatorId: source?.creatorId ?? null,
        authorName: source?.authorName ?? null,
    }
}
const form = ref(buildForm())
const selectedPurchaseInfoIds = ref<number[]>([]) //對應的購買紀錄，存在購買紀錄上，不是完成資訊的欄位
//製作/完成圖片：可逐張加浮水印（既有的圖也能補加），送出時才上傳
const processList = useWatermarkImageList({ bucket: StorageBucket.model_finish_info_images, fileNameTitle: 'model_process_img' })
const galleryList = useWatermarkImageList({ bucket: StorageBucket.model_finish_info_images, fileNameTitle: 'model_gallery_img' })

//描述插圖的孤兒檔清理：取消時保留原描述用到的圖（新增時沒有原描述，全部清掉），成功時以新描述為準
const { reset: resetDescriptionImgs, onImageUploaded: onDescriptionImageUploaded, cleanup: cleanupDescriptionImgs } = useDescriptionImageCleanup()
//有修改時點外面不會關閉，改為確認是否放棄（FormModal）
const { isDirty, markClean } = useFormDirty(() => [form.value, selectedPurchaseInfoIds.value, processList.dirtyState.value, galleryList.dirtyState.value])
watch(isOpen, (open) => {
    if (!open) return
    form.value = buildForm()
    selectedPurchaseInfoIds.value = props.source ? getFinishInfoPurchaseInfoIds(props.purchaseInfos, props.source.id) : []
    processList.setExisting(props.source?.process_imgs)
    galleryList.setExisting(props.source?.gallery)
    resetDescriptionImgs(props.source?.description)
    markClean()
})

const { submitting, submit } = useSubmitting(save)
async function save() {
    setLoadingState(true)
    let results: WatermarkImageUploadResult[]
    try {
        results = await uploadWatermarkImageLists([processList, galleryList], props.modelId)
    } catch (error) {
        setLoadingState(false)
        return sendToast({ title: '圖片上傳失敗', description: (error as Error).message || '請稍後再試', color: 'red' })
    }
    const [processResult, galleryResult] = results
    const purchaseInfoIds = [...selectedPurchaseInfoIds.value]
    const payload = { ...form.value, process_imgs: processResult.urls, gallery: galleryResult.urls, purchaseInfoIds }
    const saved = props.source
        ? await updateMyModelFinishInfo(props.source.id, payload)
        : await addMyModelFinishInfo(props.modelId, payload)
    //失敗時錯誤訊息由 API 層 toast，刪掉這次上傳的圖片，被移除/被取代的舊圖與描述圖片都先不刪，彈窗保持開啟可重試或取消
    if (!saved) {
        await Promise.all([processList.discard(processResult), galleryList.discard(galleryResult)])
        return setLoadingState(false)
    }
    //成功後才清 R2：被移除與被浮水印版本取代的舊圖，以及沒被新描述引用的描述圖片（只限編輯器上傳的）
    await Promise.all([processList.commit(processResult), galleryList.commit(galleryResult)])
    cleanupDescriptionImgs(saved.description)
    emit('saved', saved, purchaseInfoIds)
    isOpen.value = false
    setLoadingState(false)
}
</script>
