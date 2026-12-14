<template>
    <FormModal v-slot="{ requestClose }" :model-value="isOpen" :dirty="isDirty" @cancel="cancel">
        <h1>更新面板</h1>
        <div class="p-4" v-if="finishInfo">
            <MyFormGroup label="標題">
                <MyInput placeholder="標題" v-model="finishInfo.title" />
            </MyFormGroup>
            <MyFormGroup label="描述">
                <RichTextEditor v-model="finishInfo.description" :model-id="props.modelId" @image-uploaded="onDescriptionImageUploaded" />
            </MyFormGroup>
            <ModelDetialFinishInfoPurchaseInfoSelect v-model="selectedPurchaseInfoIds" :purchase-infos="props.purchaseInfos" :finish-infos="props.finishInfos" :current-finish-info-id="props.finishInfo?.id" />
            <MyFormGroup label="完成日期">
                <VDatePicker v-model="finishInfo.finished_date" />
                <TimeFormator v-if="finishInfo.finished_date" :date="finishInfo.finished_date" />
            </MyFormGroup>
            <MyFormGroup label="製作圖片">
                <input type="file" id="model_process_imgs"
                    @change="async (e) =>await handleLoadProcessImgsFileList(e, previewProcessImgs)" multiple>
                <div v-for="img, index in previewProcessImgs" :key="img">
                    <NuxtImg :modifiers="{rotate: null}" format="webp" width="200" :src="img" alt="預覽圖"/>
                    <UButton icon="i-heroicons-trash-solid" size="sm" color="red" variant="solid" :trailing="false"
                        @click="deleteProcessUploadImg(index)" />
                </div>
            </MyFormGroup>
            <MyFormGroup label="完成圖片">
                <input type="file" id="model_finished_imgs"
                    @change="async (e) =>await handleLoadGallaryImgsFileList(e, previewGalleryImgs)" multiple>
                <div v-for="img, index in previewGalleryImgs" :key="img">
                    <NuxtImg :modifiers="{rotate: null}" format="webp" width="200" :src="img" alt="預覽圖"/>
                    <UButton icon="i-heroicons-trash-solid" size="sm" color="red" variant="solid" :trailing="false"
                        @click="deleteGalleryUploadImg(index)" />
                </div>
            </MyFormGroup>
            <MyFormGroup label="YouTube 影片">
                <VideoLinksInput v-model="finishInfo.videos" />
            </MyFormGroup>
            <div class="ml-auto flex">
                <UButton class="block mr-5" label="確認修改" @click="fetchUpdateFinishInfo" color="primary" />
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
import type { UpdateFinishInfoRequest, ModelFinishInfo } from '~/types/finishInfo';

const emit = defineEmits(['success', 'close'])
const props = defineProps<{
    isOpen: boolean,
    modelId: number,
    purchaseInfos: PurchaseInfo[],
    finishInfos: ModelFinishInfo[],
    finishInfo: ModelFinishInfo | null,
}>()

const { setLoadingState } = useMyModelStore()
const { 
    finishInfo, 
    previewProcessImgs,
    previewGalleryImgs,
    process_imgs_file_list, 
    gallery_imgs_file_list,
    deleteProcessImgs,
    deleteGalleryImgs,
    handleLoadProcessImgsFileList, 
    handleLoadGallaryImgsFileList,
    deleteProcessUploadImg,
    deleteGalleryUploadImg,
    getModelFinishImagePublicUrl
 } = useMyModelImg()

const { updateMyModelFinishInfo } = useMyModelsAPI()
const { uploadMultipleImagesToS3, processRemoveFinishInfoImgs } = useS3()

const isOpen = computed(() => props.isOpen)
const originalDescription = ref('') //記錄修改前的描述：取消時還原，並用來判斷哪些描述圖片要清掉
//開啟時記下可編輯欄位的原值：編輯是直接改 props.finishInfo，取消時整份還原
type EditableFields = Pick<ModelFinishInfo, 'title' | 'finished_date' | 'process_imgs' | 'gallery' | 'videos'>
let originalFields: EditableFields | null = null
function pickEditableFields(info: ModelFinishInfo): EditableFields {
    return { title: info.title, finished_date: info.finished_date, process_imgs: [...(info.process_imgs ?? [])], gallery: [...(info.gallery ?? [])], videos: [...(info.videos ?? [])] }
}
const { reset: resetDescriptionImgs, onImageUploaded: onDescriptionImageUploaded, cleanup: cleanupDescriptionImgs } = useDescriptionImageCleanup()
onMounted(()=>{
    finishInfo.value = props.finishInfo!
})
const selectedPurchaseInfoIds = ref<number[]>([]) //對應的購買紀錄（存在購買紀錄上），存檔成功才同步回本地資料，取消不用還原
//有修改時點外面不會關閉，改為確認是否放棄（FormModal）；編輯是直接改 props.finishInfo
//圖片比既有圖片清單與新選的檔案數（預覽圖由下方 watch 稍後才帶入，不能拿來比）
const { isDirty, markClean } = useFormDirty(() => [
    props.finishInfo?.title, props.finishInfo?.description, props.finishInfo?.finished_date, selectedPurchaseInfoIds.value,
    props.finishInfo?.process_imgs, props.finishInfo?.gallery, process_imgs_file_list.value.length, gallery_imgs_file_list.value.length, props.finishInfo?.videos,
])
//每次打開面板重新記錄原描述、目前對應的購買紀錄與描述圖片候選
watch(isOpen, (open) => {
    if (!open) return
    originalDescription.value = props.finishInfo?.description ?? ''
    originalFields = props.finishInfo ? pickEditableFields(props.finishInfo) : null
    selectedPurchaseInfoIds.value = props.finishInfo ? getFinishInfoPurchaseInfoIds(props.purchaseInfos, props.finishInfo.id) : []
    resetDescriptionImgs(originalDescription.value)
    markClean()
}, { immediate: true })

//取消（取消、點外面、確認放棄修改都會呼叫）：標題、描述、完成日期、圖片與影片清單都還原成開啟時的內容，並清掉這次上傳但沒存成功的圖片
function cancel() {
    if (props.finishInfo && originalFields) {
        //儲存失敗時新上傳的圖已加進清單但沒存進資料庫，屬於這次流程上傳的孤兒檔
        const unsavedProcess = (props.finishInfo.process_imgs ?? []).filter(img => !originalFields!.process_imgs?.includes(img))
        const unsavedGallery = (props.finishInfo.gallery ?? []).filter(img => !originalFields!.gallery?.includes(img))
        if (unsavedProcess.length || unsavedGallery.length) processRemoveFinishInfoImgs(unsavedProcess, unsavedGallery)
        Object.assign(props.finishInfo, pickEditableFields({ ...props.finishInfo, ...originalFields }), { description: originalDescription.value })
    }
    deleteProcessImgs.value = []
    deleteGalleryImgs.value = []
    process_imgs_file_list.value = []
    gallery_imgs_file_list.value = []
    syncPreviewImgs()
    cleanupDescriptionImgs(originalDescription.value)
    emit('close')
}

//預覽圖跟著目前的圖片清單（還原後也要重新帶入）
function syncPreviewImgs() {
    previewProcessImgs.value = (props.finishInfo?.process_imgs ?? []).map(img => getModelFinishImagePublicUrl(img))
    previewGalleryImgs.value = (props.finishInfo?.gallery ?? []).map(img => getModelFinishImagePublicUrl(img))
}
watch(() => props.finishInfo, () => {
    if(!props.finishInfo) return alert('注意:沒有更新資料')
    syncPreviewImgs()
},{immediate:true})

async function fetchUpdateFinishInfo() {
    if(!props.finishInfo) return alert('注意:沒有更新資料')
    setLoadingState(true);
    await fetchUploadImageToSupabaseStorage();
    const purchaseInfoIds = [...selectedPurchaseInfoIds.value]
    const updated = await updateMyModelFinishInfo(props.finishInfo.id, { ...props.finishInfo, purchaseInfoIds })
    //失敗時錯誤訊息由 API 層 toast，被移除的圖片與描述圖片都先不刪，面板保持開啟可重試或取消
    if (!updated) return setLoadingState(false)
    //更新成功才清 R2：被移除的製作/完成圖片，以及沒被新描述引用的描述圖片（只限編輯器上傳的）
    processRemoveFinishInfoImgs(deleteProcessImgs.value, deleteGalleryImgs.value)
    deleteProcessImgs.value = []
    deleteGalleryImgs.value = []
    cleanupDescriptionImgs(props.finishInfo.description)
    originalDescription.value = props.finishInfo.description ?? ''
    emit('success', purchaseInfoIds)
}

async function fetchUploadImageToSupabaseStorage() {
    if(!props.finishInfo) return
    //上傳新增的製作/完成圖片（被移除的圖片等更新成功後才刪）
    const promises:Promise<string[]>[] = []
    if (process_imgs_file_list.value?.length) {
        promises.push(uploadMultipleImagesToS3(process_imgs_file_list.value, {
            bucketName: StorageBucket.model_finish_info_images,
            modelId: props.modelId!,
            fileNameTitle: 'model_process_img'
        }))
    }else promises.push(new Promise((res)=>res([])))

    if (gallery_imgs_file_list.value?.length) {
        promises.push(uploadMultipleImagesToS3(gallery_imgs_file_list.value, {
            bucketName: StorageBucket.model_finish_info_images,
            modelId: props.modelId!,
            fileNameTitle: 'model_gallery_img'
        }))
    }else promises.push(new Promise((res)=>res([])))

    const imageResArray = await Promise.all(promises)
    imageResArray[0].forEach(imgUrl => props.finishInfo?.process_imgs?.push(imgUrl))
    imageResArray[1].forEach(imgUrl => props.finishInfo?.gallery?.push(imgUrl))
    if(imageResArray[0].length) process_imgs_file_list.value.length = 0 //釋放圖片資源
    if(imageResArray[1].length) gallery_imgs_file_list.value.length = 0 //釋放圖片資源
}
</script>