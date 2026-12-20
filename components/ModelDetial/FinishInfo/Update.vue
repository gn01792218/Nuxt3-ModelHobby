<template>
    <FormModal v-slot="{ requestClose }" :model-value="isOpen" :dirty="isDirty" @cancel="cancel">
        <h1>更新面板</h1>
        <div class="p-4" v-if="props.finishInfo">
            <MyFormGroup label="標題">
                <MyInput placeholder="標題" v-model="props.finishInfo.title" />
            </MyFormGroup>
            <MyFormGroup label="描述">
                <RichTextEditor v-model="props.finishInfo.description" :model-id="props.modelId" @image-uploaded="onDescriptionImageUploaded" />
            </MyFormGroup>
            <ModelDetialFinishInfoPurchaseInfoSelect v-model="selectedPurchaseInfoIds" :purchase-infos="props.purchaseInfos" :finish-infos="props.finishInfos" :current-finish-info-id="props.finishInfo?.id" />
            <MyFormGroup label="完成日期">
                <VDatePicker v-model="props.finishInfo.finished_date" />
                <TimeFormator v-if="props.finishInfo.finished_date" :date="props.finishInfo.finished_date" />
            </MyFormGroup>
            <MyFormGroup label="製作圖片">
                <WatermarkImageList :list="processList" />
            </MyFormGroup>
            <MyFormGroup label="完成圖片">
                <WatermarkImageList :list="galleryList" />
            </MyFormGroup>
            <MyFormGroup label="YouTube 影片">
                <VideoLinksInput v-model="props.finishInfo.videos" />
            </MyFormGroup>
            <div class="ml-auto flex">
                <UButton class="block mr-5" label="確認修改" :disabled="isCompressing" @click="fetchUpdateFinishInfo" color="primary" />
                <UButton class="block" label="取消" @click="requestClose" color="secondary" variant="outline" />
            </div>
        </div>
    </FormModal>
</template>

<script setup lang="ts">
import type { PurchaseInfo } from "~/types/purchaseInfo";
import { useMyModelStore } from '~/store/useMyModelStore';
import useMyModelsAPI from "~/composables/api/useMyModelsAPI"
import { StorageBucket } from "~/types/storage";
import type { ModelFinishInfo } from '~/types/finishInfo';
import useWatermarkImageList, { uploadWatermarkImageLists, type WatermarkImageUploadResult } from "~/composables/useWatermarkImageList";

const emit = defineEmits(['success', 'close'])
const props = defineProps<{
    isOpen: boolean,
    modelId: number,
    purchaseInfos: PurchaseInfo[],
    finishInfos: ModelFinishInfo[],
    finishInfo: ModelFinishInfo | null,
}>()

const { setLoadingState } = useMyModelStore()
const { updateMyModelFinishInfo } = useMyModelsAPI()
const { sendToast } = useMyToast()

const isOpen = computed(() => props.isOpen)
const originalDescription = ref('') //記錄修改前的描述：取消時還原，並用來判斷哪些描述圖片要清掉
//開啟時記下可編輯欄位的原值：編輯是直接改 props.finishInfo，取消時整份還原；圖片清單存檔成功才寫回
type EditableFields = Pick<ModelFinishInfo, 'title' | 'finished_date' | 'videos'>
let originalFields: EditableFields | null = null
function pickEditableFields(info: ModelFinishInfo): EditableFields {
    return { title: info.title, finished_date: info.finished_date, videos: [...(info.videos ?? [])] }
}
//製作/完成圖片：可逐張加浮水印（既有的圖也能補加），送出時才上傳
const processList = useWatermarkImageList({ bucket: StorageBucket.model_finish_info_images, fileNameTitle: 'model_process_img' })
const galleryList = useWatermarkImageList({ bucket: StorageBucket.model_finish_info_images, fileNameTitle: 'model_gallery_img' })
const isCompressing = computed(() => processList.compressing.value || galleryList.compressing.value)
function syncImageLists() {
    processList.setExisting(props.finishInfo?.process_imgs)
    galleryList.setExisting(props.finishInfo?.gallery)
}

const { reset: resetDescriptionImgs, onImageUploaded: onDescriptionImageUploaded, cleanup: cleanupDescriptionImgs } = useDescriptionImageCleanup()
const selectedPurchaseInfoIds = ref<number[]>([]) //對應的購買紀錄（存在購買紀錄上），存檔成功才同步回本地資料，取消不用還原
//有修改時點外面不會關閉，改為確認是否放棄（FormModal）；編輯是直接改 props.finishInfo
const { isDirty, markClean } = useFormDirty(() => [
    props.finishInfo?.title, props.finishInfo?.description, props.finishInfo?.finished_date, selectedPurchaseInfoIds.value,
    processList.dirtyState.value, galleryList.dirtyState.value, props.finishInfo?.videos,
])
//每次打開面板重新記錄原描述、目前對應的購買紀錄、圖片清單與描述圖片候選
watch(isOpen, (open) => {
    if (!open) return
    originalDescription.value = props.finishInfo?.description ?? ''
    originalFields = props.finishInfo ? pickEditableFields(props.finishInfo) : null
    selectedPurchaseInfoIds.value = props.finishInfo ? getFinishInfoPurchaseInfoIds(props.purchaseInfos, props.finishInfo.id) : []
    syncImageLists()
    resetDescriptionImgs(originalDescription.value)
    markClean()
}, { immediate: true })
watch(() => props.finishInfo, syncImageLists)

//取消（取消、點外面、確認放棄修改都會呼叫）：標題、描述、完成日期與影片還原成開啟時的內容，圖片清單回到已儲存的圖片
function cancel() {
    if (props.finishInfo && originalFields) {
        Object.assign(props.finishInfo, originalFields, { description: originalDescription.value })
    }
    syncImageLists()
    cleanupDescriptionImgs(originalDescription.value)
    emit('close')
}

async function fetchUpdateFinishInfo() {
    if (!props.finishInfo) return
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
    const updated = await updateMyModelFinishInfo(props.finishInfo.id, { ...props.finishInfo, process_imgs: processResult.urls, gallery: galleryResult.urls, purchaseInfoIds })
    //失敗時錯誤訊息由 API 層 toast，刪掉這次上傳的圖片，被移除/被取代的舊圖與描述圖片都先不刪，面板保持開啟可重試或取消
    if (!updated) {
        await Promise.all([processList.discard(processResult), galleryList.discard(galleryResult)])
        return setLoadingState(false)
    }
    //更新成功才寫回本地資料並清 R2：被移除與被浮水印版本取代的舊圖，以及沒被新描述引用的描述圖片（只限編輯器上傳的）
    props.finishInfo.process_imgs = processResult.urls
    props.finishInfo.gallery = galleryResult.urls
    await Promise.all([processList.commit(processResult), galleryList.commit(galleryResult)])
    cleanupDescriptionImgs(props.finishInfo.description)
    originalDescription.value = props.finishInfo.description ?? ''
    emit('success', purchaseInfoIds)
}
</script>
