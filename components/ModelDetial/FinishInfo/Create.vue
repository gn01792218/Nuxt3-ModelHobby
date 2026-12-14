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
                <UButton class="block mr-5" label="確認修改" @click="fetchCreateFinishInfo" color="primary" />
                <UButton class="block" label="取消" @click="requestClose" color="secondary" variant="outline" />
            </div>
        </div>
    </FormModal>
</template>

<script setup lang="ts">
import type { ModelFinishInfo } from "~/types/finishInfo";
import type { PurchaseInfo } from "~/types/purchaseInfo";
import { useMyModelStore } from '~/store/useMyModelStore';
import useMyModelsAPI from "~/composables/api/useMyModelsAPI"
import { StorageBucket } from "~/types/storage";

const emit = defineEmits(['success', 'close'])
const props = defineProps<{
    isOpen: boolean,
    modelId: number,
    purchaseInfos: PurchaseInfo[],
    finishInfos: ModelFinishInfo[],
}>()

const { setLoadingState } = useMyModelStore()
const { 
    finishInfo,
    previewProcessImgs,
    previewGalleryImgs,
    deleteProcessImgs,
    deleteGalleryImgs,
    process_imgs_file_list, 
    gallery_imgs_file_list ,
    handleLoadProcessImgsFileList, 
    handleLoadGallaryImgsFileList,
    deleteProcessUploadImg,
    deleteGalleryUploadImg
} = useMyModelImg()
const { addMyModelFinishInfo } = useMyModelsAPI()
const { uploadMultipleImagesToS3, processRemoveFinishInfoImgs } = useS3()

const isOpen = computed(() => props.isOpen)
const selectedPurchaseInfoIds = ref<number[]>([]) //對應的購買紀錄，不放進 finishInfo 本身（不是完成資訊的欄位）

function resetData(){
    finishInfo.value = {
        process_imgs:[],
        gallery:[],
        videos:[]
    }
    previewProcessImgs.value = []
    previewGalleryImgs.value = []
}   

//描述插圖的孤兒檔清理：新增時沒有原描述，取消時這次上傳的描述圖全刪，成功時刪掉插了又移除的
const { reset: resetDescriptionImgs, onImageUploaded: onDescriptionImageUploaded, cleanup: cleanupDescriptionImgs } = useDescriptionImageCleanup()
//有修改時點外面不會關閉，改為確認是否放棄（FormModal）；圖片只比數量
const { isDirty, markClean } = useFormDirty(() => [
    finishInfo.value.title, finishInfo.value.description, finishInfo.value.finished_date, selectedPurchaseInfoIds.value,
    previewProcessImgs.value.length, previewGalleryImgs.value.length, finishInfo.value.videos,
])
watch(isOpen, (open) => {
    if (!open) return
    resetDescriptionImgs()
    selectedPurchaseInfoIds.value = []
    markClean()
}, { immediate: true })

//放棄新增（取消、點外面、確認放棄修改都會呼叫）
function cancel() {
    cleanupDescriptionImgs(null)
    finishInfo.value.description = ''
    emit('close')
}

async function fetchCreateFinishInfo() {
    setLoadingState(true);
    await fetchUploadImageToCloud();
    const purchaseInfoIds = [...selectedPurchaseInfoIds.value]
    const created = await addMyModelFinishInfo(props.modelId, { ...finishInfo.value, purchaseInfoIds })
    //失敗時錯誤訊息由 API 層 toast，面板保持開啟可重試或取消
    if (!created) return setLoadingState(false)
    cleanupDescriptionImgs(created.description)
    emit('success', created, purchaseInfoIds)
    resetData()
}

async function fetchUploadImageToCloud() {
    //先處理要被刪除的圖片(WHY????)
    processRemoveFinishInfoImgs(deleteProcessImgs.value, deleteGalleryImgs.value)
    //再看看有沒有要新上傳的圖片
    if (process_imgs_file_list.value?.length) {
        const newImgUrls = await uploadMultipleImagesToS3(process_imgs_file_list.value, {
            bucketName: StorageBucket.model_finish_info_images,
            modelId: props.modelId!,
            fileNameTitle: 'model_process_img'
        })
        newImgUrls.forEach(imgUrl => finishInfo.value.process_imgs?.push(imgUrl))
        process_imgs_file_list.value.length = 0 //釋放圖片資源
    } 
    if (gallery_imgs_file_list.value?.length) {
        const newImgUrls = await uploadMultipleImagesToS3(gallery_imgs_file_list.value, {
            bucketName: StorageBucket.model_finish_info_images,
            modelId: props.modelId!,
            fileNameTitle: 'model_gallery_img'
        })
        newImgUrls.forEach(imgUrl => finishInfo.value.gallery?.push(imgUrl))
        gallery_imgs_file_list.value.length = 0 //釋放圖片資源
    } 
}
</script>