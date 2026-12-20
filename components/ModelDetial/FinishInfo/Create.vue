<template>
    <FormModal v-slot="{ requestClose }" :model-value="isOpen" :dirty="isDirty" @cancel="cancel">
        <h1>創建面板</h1>
        <div class="p-4">
            <MyFormGroup label="標題">
                <MyInput placeholder="標題" v-model="finishInfo.title" />
            </MyFormGroup>
            <MyFormGroup label="描述">
                <RichTextEditor v-model="finishInfo.description" :model-id="props.modelId" @image-uploaded="onDescriptionImageUploaded" />
            </MyFormGroup>
            <ModelDetialFinishInfoPurchaseInfoSelect v-model="selectedPurchaseInfoIds" :purchase-infos="props.purchaseInfos" :finish-infos="props.finishInfos" />
            <MyFormGroup label="完成日期">
                <VDatePicker v-model="finishInfo.finished_date" />
                <TimeFormator v-if="finishInfo.finished_date" :date="finishInfo.finished_date" />
            </MyFormGroup>
            <MyFormGroup label="製作圖片">
                <WatermarkImageList :list="processList" />
            </MyFormGroup>
            <MyFormGroup label="完成圖片">
                <WatermarkImageList :list="galleryList" />
            </MyFormGroup>
            <MyFormGroup label="YouTube 影片">
                <VideoLinksInput v-model="finishInfo.videos" />
            </MyFormGroup>
            <div class="ml-auto flex">
                <UButton class="block mr-5" label="確認修改" :disabled="isCompressing" @click="fetchCreateFinishInfo" color="primary" />
                <UButton class="block" label="取消" @click="requestClose" color="secondary" variant="outline" />
            </div>
        </div>
    </FormModal>
</template>

<script setup lang="ts">
import type { CreateFinishInfoRequest, ModelFinishInfo } from "~/types/finishInfo";
import type { PurchaseInfo } from "~/types/purchaseInfo";
import { useMyModelStore } from '~/store/useMyModelStore';
import useMyModelsAPI from "~/composables/api/useMyModelsAPI"
import { StorageBucket } from "~/types/storage";
import useWatermarkImageList, { uploadWatermarkImageLists, type WatermarkImageUploadResult } from "~/composables/useWatermarkImageList";

const emit = defineEmits(['success', 'close'])
const props = defineProps<{
    isOpen: boolean,
    modelId: number,
    purchaseInfos: PurchaseInfo[],
    finishInfos: ModelFinishInfo[],
}>()

const { setLoadingState } = useMyModelStore()
const { addMyModelFinishInfo } = useMyModelsAPI()
const { sendToast } = useMyToast()

const isOpen = computed(() => props.isOpen)
const finishInfo = ref<CreateFinishInfoRequest>(emptyFinishInfo())
const selectedPurchaseInfoIds = ref<number[]>([]) //對應的購買紀錄，不放進 finishInfo 本身（不是完成資訊的欄位）
//製作/完成圖片：可逐張加浮水印，送出時才上傳
const processList = useWatermarkImageList({ bucket: StorageBucket.model_finish_info_images, fileNameTitle: 'model_process_img' })
const galleryList = useWatermarkImageList({ bucket: StorageBucket.model_finish_info_images, fileNameTitle: 'model_gallery_img' })
const isCompressing = computed(() => processList.compressing.value || galleryList.compressing.value)

function emptyFinishInfo(): CreateFinishInfoRequest {
    return { process_imgs: [], gallery: [], videos: [] }
}

function resetData(){
    finishInfo.value = emptyFinishInfo()
    processList.reset()
    galleryList.reset()
}

//描述插圖的孤兒檔清理：新增時沒有原描述，取消時這次上傳的描述圖全刪，成功時刪掉插了又移除的
const { reset: resetDescriptionImgs, onImageUploaded: onDescriptionImageUploaded, cleanup: cleanupDescriptionImgs } = useDescriptionImageCleanup()
//有修改時點外面不會關閉，改為確認是否放棄（FormModal）
const { isDirty, markClean } = useFormDirty(() => [
    finishInfo.value.title, finishInfo.value.description, finishInfo.value.finished_date, selectedPurchaseInfoIds.value,
    processList.dirtyState.value, galleryList.dirtyState.value, finishInfo.value.videos,
])
watch(isOpen, (open) => {
    if (!open) return
    resetDescriptionImgs()
    selectedPurchaseInfoIds.value = []
    markClean()
}, { immediate: true })

//放棄新增（取消、點外面、確認放棄修改都會呼叫）：圖片都還沒上傳，清掉清單即可
function cancel() {
    cleanupDescriptionImgs(null)
    finishInfo.value.description = ''
    processList.reset()
    galleryList.reset()
    emit('close')
}

async function fetchCreateFinishInfo() {
    setLoadingState(true);
    let results: WatermarkImageUploadResult[]
    try {
        results = await uploadWatermarkImageLists([processList, galleryList], props.modelId)
    } catch (error) {
        setLoadingState(false)
        return sendToast({ title: '圖片上傳失敗', description: (error as Error).message || '請稍後再試', color: 'red' })
    }
    const [processResult, galleryResult] = results
    const purchaseInfoIds = [...selectedPurchaseInfoIds.value]
    const created = await addMyModelFinishInfo(props.modelId, { ...finishInfo.value, process_imgs: processResult.urls, gallery: galleryResult.urls, purchaseInfoIds })
    //失敗時錯誤訊息由 API 層 toast，刪掉這次上傳的圖片，面板保持開啟可重試或取消
    if (!created) {
        await Promise.all([processList.discard(processResult), galleryList.discard(galleryResult)])
        return setLoadingState(false)
    }
    cleanupDescriptionImgs(created.description)
    emit('success', created, purchaseInfoIds)
    resetData()
}
</script>
