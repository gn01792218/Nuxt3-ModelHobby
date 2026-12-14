<template>
    <section>
        <section>
            <NuxtImg :modifiers="{rotate: null}" format="webp" width="300" :src="getModelMainImagePublicUrl(currentModel?.main_img || '')"/>
            <p>品牌 : {{ currentModel?.brand }} ({{ currentModel?.article_number }})</p>
            <p>比例 : {{ currentModel?.scale }}</p>
            <p>題材 : {{ currentModel?.theme }}</p>
            <p class="text-3xl font-extrabold">{{ currentModel?.name_zh }}</p>
            <p class="text-2xl">{{ currentModel?.name_en }}</p>
            <p v-if="currentModel?.display_name">展示名稱 : {{ currentModel.display_name }}</p>
        </section>
        <div>
            <UButton label="修改" color="primary" @click="showEditPanelHandel()" />
            <FormModal v-model="showEditPanel" :dirty="isDirty">
            <div class="p-4">
                <MyFormGroup label="中文名稱">
                    <MyInput placeholder="中文名稱" v-model="editModel.name_zh" />
                </MyFormGroup>
                <MyFormGroup label="英文名稱">
                    <MyInput placeholder="英文名稱" v-model="editModel.name_en" />
                </MyFormGroup>
                <MyFormGroup label="展示名稱">
                    <MyInput placeholder="展示名稱（未填則顯示中文名稱）" v-model="editModel.display_name" />
                </MyFormGroup>
                <MyFormGroup label="品牌">
                    <MySelect v-model="editModel.brand" :options="brandOptions" placeholder="選擇品牌" />
                </MyFormGroup>
                <MyFormGroup label="類型">
                    <MySelect v-model="editModel.type" :options="typeOptions" placeholder="選擇類型" />
                </MyFormGroup>
                <MyFormGroup label="比例">
                    <MySelect v-model="editModel.scale" :options="scaleOptions" placeholder="選擇比例" />
                </MyFormGroup>
                <MyFormGroup label="題材">
                    <MySelect v-model="editModel.theme" :options="themeOptions" placeholder="選擇題材" />
                </MyFormGroup>
                <MyFormGroup label="產品編號">
                    <MyInput placeholder="產品編號" v-model="editModel.article_number" />
                </MyFormGroup>
                <MyFormGroup label="封面圖片">
                    <input type="file" id="model_main_img" @change="async (e)=> main_img_file =await handleUploadMutipleImgs(e, ref(previewImg))">
                    <NuxtImg v-show="previewImg[0]" format="webp" width="200" :src="previewImg[0]" alt="預覽圖"/>
                </MyFormGroup>
                <MyFormGroup label="YouTube 影片（展示頁上方的影片區，例如開箱、介紹）">
                    <VideoLinksInput v-model="editModel.videos" />
                </MyFormGroup>
                <UButton class="mr-5" v-show="currentModel" label="確認修改" color="primary" @click="fetchUpdateModel" />
                <UButton v-show="currentModel" label="重置資料" color="secondary" variant="outline" @click="resetData" />
            </div>
            </FormModal>
        </div>
    </section>
</template>

<script setup lang="ts">
import useMyModelsAPI from "~/composables/api/useMyModelsAPI"
import { type Model, ModelBrand, ModelType, ModelScale, ModelTheme } from "~/types/model"
import { useMyModelStore } from '~/store/useMyModelStore';
import { StorageBucket } from "~/types/storage";
const props = defineProps<{
    currentModel: Model
}>()

const { handleUploadMutipleImgs } = useUploadImage()
const { getModelMainImagePublicUrl } = useMyModelImg()
const { uploadMultipleImagesToS3, removeImageFromS3Storage } = useS3()
const { setLoadingState } = useMyModelStore()
const { updateMyModelData } = useMyModelStore()
const { updateMyModel } = useMyModelsAPI()

const showEditPanel = ref(false)

const editModel = ref<Model>({
    ...props.currentModel
})
const previewImg = ref<string[]>([])
const main_img_file = ref<FileList | null>(null)
const brandOptions = Object.values(ModelBrand)
const typeOptions = Object.values(ModelType)
const scaleOptions = Object.values(ModelScale)
const themeOptions = Object.values(ModelTheme)

async function fetchUpdateModel() {
    setLoadingState(true)
    const oldMainImg = props.currentModel?.main_img
    let newMainImg: string | undefined
    //上傳圖片到supabase storage中, 並獲取要存於DB的路徑string
    if(main_img_file.value){ //假如有上傳圖片的話
        const imgs = await uploadMultipleImagesToS3(main_img_file.value, {
            bucketName: StorageBucket.images,
            modelId: props.currentModel.id!,
            fileNameTitle: 'model_main_img'
        })
        newMainImg = imgs[0]
        main_img_file.value = null //釋放圖片資源，避免重複上傳
    }
    const updateModel = await updateMyModel(props.currentModel.id, {
        ...editModel.value,
        ...(newMainImg ? { main_img: newMainImg } : {})
    })
    if (!updateModel) {
        //更新失敗（錯誤訊息已跳出）：刪掉這次新上傳的圖，保留原本的封面與面板讓使用者修正
        if (newMainImg) await removeImageFromS3Storage({bucketName:StorageBucket.images, url:newMainImg})
        setLoadingState(false)
        return
    }
    //R2 刪檔等 API 成功後才做：有換封面才刪舊圖
    if (newMainImg && oldMainImg && oldMainImg !== newMainImg) {
        removeImageFromS3Storage({bucketName:StorageBucket.images, url:oldMainImg})
    }
    updateMyModelData(updateModel)
    showEditPanel.value = false
    setLoadingState(false)
}
// 複製一份再編輯，避免還沒儲存就改到畫面上的資料
function resetData() {
    editModel.value = { ...props.currentModel }
}

//有修改時點外面不會關閉，改為確認是否放棄（FormModal）
const { isDirty, markClean } = useFormDirty(() => [editModel.value, main_img_file.value])

function showEditPanelHandel() {
    showEditPanel.value = !showEditPanel.value
    editModel.value = { ...props.currentModel }
    previewImg.value = [getModelMainImagePublicUrl(props.currentModel?.main_img!)]
    main_img_file.value = null //上次選了圖但沒儲存就關閉時，不帶到這次
    markClean()
}
</script>