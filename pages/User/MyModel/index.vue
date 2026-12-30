<template>
   <main>
      <!-- 新增模型不需要完整清單，放在 gate 外面；失敗重試只由統計板這個 gate 顯示 -->
      <OwnerDataGate skeleton="text">
         <MyModelStatisticsBoard />
      </OwnerDataGate>
      <section class="w-full bg-acent-500 flex justify-end rounded-t-md p-1">
         <div>
            <UButton color="ochre" variant="solid" @click="showAddModelPanel = !showAddModelPanel">
               <UIcon name="i-heroicons-plus-circle-16-solid" />
               添加模型
            </UButton>
            <FormModal
               v-model="showAddModelPanel"
               size="lg"
               title="新增模型"
               icon="i-heroicons-plus"
               submit-label="新增"
               :submit-disabled="compressingCover || processList.compressing.value || galleryList.compressing.value"
               :dirty="isAddModelDirty"
               :busy="submitting"
               @submit="submit"
            >
               <ModelFormBaseFields :form="model" />
               <ModelFormCoverField v-model="mainImgFile" v-model:compressing="compressingCover" />
               <ModelFormSizeFields :form="modelSize" />
               <ModelFormPurchaseFields :form="modelPurchaseInfo" />
               <FormSection title="完成資訊" hint="還沒完成可以先不填" :columns="1">
                  <MyFormGroup label="完成日期">
                     <DateField v-model="modelFinishInfo.finished_date" label="完成日期" />
                  </MyFormGroup>
                  <MyFormGroup label="製作圖片">
                     <WatermarkImageList :list="processList" />
                  </MyFormGroup>
                  <MyFormGroup label="完成圖片">
                     <WatermarkImageList :list="galleryList" />
                  </MyFormGroup>
               </FormSection>
            </FormModal>
         </div>
      </section>
      <OwnerDataGate skeleton="cards" :show-error="false">
         <MyModelTabsArea :un-stock-in-models="unStockInModels" :un-finished-models="unFinishedModels"
            :finished-models="finishedModels" :selled-models="selledModels" />
      </OwnerDataGate>
   </main>
</template>

<script setup lang="ts">
import useMyModelsAPI from "~/composables/api/useMyModelsAPI"
import {
   type ModelSize,
   type Model,
   SizeUnit
} from "~/types/model"
import type { PurchaseInfoForm } from "~/types/purchaseInfo"
import { type ModelFinishInfo } from "~/types/finishInfo"
import { StorageBucket } from "~/types/storage"
import useWatermarkImageList, { uploadWatermarkImageLists } from "~/composables/useWatermarkImageList"
import { useMyModelStore } from '~/store/useMyModelStore'
import { createEmptyPurchaseInfoForm, withoutEmptyRows } from '~/utils/purchaseInfoForm'
import { parsePurchaseInfoInput } from '~/utils/modelInput'
import { getValidModelOptionValues } from '~/utils/modelOption'

const { fetchALlModels } = useFetchMyModels()
const { addMyModel, addMyModelsSize, addMyModelFinishInfo } = useMyModelsAPI()
const {
   unStockInModels,
   unFinishedModels,
   finishedModels,
   selledModels,
} = storeToRefs(useMyModelStore())

const { setLoadingState } = useMyModelStore()
//模型卡片的展示頁瀏覽次數：每次進到這頁重新抓，背景載入不擋畫面
const { load: loadModelViewCounts } = useItemViewCounts('model')
onMounted(() => loadModelViewCounts())
const { uploadMultipleImagesToS3, removeImageFromS3Storage } = useS3()
const { user } = useUser()
const { sendToast } = useMyToast()

const showAddModelPanel = ref(false)
const modelSize = ref<ModelSize>({
   unit: SizeUnit.MM,
   width: 0,
   length: 0,
   height: 0
})
const modelPurchaseInfo = ref<PurchaseInfoForm>(createEmptyPurchaseInfoForm())
const modelFinishInfo = ref<Partial<ModelFinishInfo>>({
   process_imgs: [],
   gallery: []
})
//清單還沒載入成功時為 null，表單預設值不會因此清掉上次的選擇
const { lists: modelOptionLists, reloadAndFixModelOptions } = useModelOptions()
const model = reactive<Model>({
   name_zh: '',
   name_en: '',
   display_name: '',
   userId: '',
   ...getValidModelOptionValues(modelOptionLists.value),
})
const mainImgFile = ref<File | null>(null)
const compressingCover = ref(false)
//製作/完成圖片：可逐張加浮水印，送出時才上傳
const processList = useWatermarkImageList({ bucket: StorageBucket.model_finish_info_images, fileNameTitle: 'model_process_img' })
const galleryList = useWatermarkImageList({ bucket: StorageBucket.model_finish_info_images, fileNameTitle: 'model_gallery_img' })

//有修改時點外面不會關閉，改為確認是否放棄（FormModal）
const { isDirty: isAddModelDirty, markClean: markAddModelClean } = useFormDirty(() => [
   model, modelSize.value, modelPurchaseInfo.value, modelFinishInfo.value.finished_date,
   mainImgFile.value, processList.dirtyState.value, galleryList.dirtyState.value,
])
//打開時品牌／比例／題材沿用上次選的值，但已被改名或刪除的換成預設值
watch(showAddModelPanel, (open) => {
   if (!open) return
   Object.assign(model, getValidModelOptionValues(modelOptionLists.value, model))
   //購買日期沒填時帶入今天（例如上次清除過、或頁面開著跨日）
   if (!modelPurchaseInfo.value.purchase_date) modelPurchaseInfo.value.purchase_date = new Date()
   markAddModelClean()
})

const { submitting, submit } = useSubmitting(fetchAddMyModel)
async function fetchAddMyModel() {
   if (!user.value) return sendToast({ title: '請先登入會員', color: 'red' })
   //購買紀錄先用 server 同一套欄位檢查，有錯就不上傳圖片（失敗時會刪掉這次上傳的圖片，要重選）
   const purchaseInfo = withoutEmptyRows(modelPurchaseInfo.value)
   const purchaseInfoError = parsePurchaseInfoInput(purchaseInfo).error
   if (purchaseInfoError) return sendToast({ title: '購買資訊有誤', description: purchaseInfoError, color: 'red' })
   setLoadingState(true)
   //先處理圖片
   let uploads: Awaited<ReturnType<typeof processGetUploadImages>>
   try {
      uploads = await processGetUploadImages()
   } catch (error) {
      setLoadingState(false)
      return sendToast({ title: '圖片上傳失敗', description: (error as Error).message || '請稍後再試', color: 'red' })
   }
   const { main_img, processResult, galleryResult } = uploads
   const discardFinishImgs = () => Promise.all([processList.discard(processResult), galleryList.discard(galleryResult)])
   model.userId = user.value?.id //紀錄userId
   //模型與購買明細一起建立，購買明細失敗時模型也不會被建立；fetchApiBase 失敗時回傳 null（錯誤訊息已由它跳出）
   const myModel = await addMyModel(model, purchaseInfo).catch(() => null)
   if(!myModel){
      //模型沒建立成功，刪除這次流程上傳的圖片，避免留下孤兒檔
      if (main_img) await removeImageFromS3Storage({bucketName: StorageBucket.images, url:main_img})
      await discardFinishImgs()
      setLoadingState(false)
      //可能是品牌／比例／題材剛被改名或刪除：重新載入清單並把已不在清單的欄位換回預設，表單其他內容保留
      return reloadAndFixModelOptions(model)
   }
   //添加尺寸
   await Promise.allSettled([addMyModelsSize(myModel.id, modelSize.value)])
   //添加完成資訊；失敗時刪除這次上傳的完成照
   const finishInfo = await addMyModelFinishInfo(myModel.id, modelFinishInfo.value).catch(() => null)
   if(!finishInfo) await discardFinishImgs()
   //等待全部完成
   //重新拉取資料
   await fetchALlModels()
   //reset
   model.name_zh = ''
   model.name_en = ''
   model.display_name = ''
   showAddModelPanel.value = false
   resetAllUploadImageProcess()
   //關閉loading
   setLoadingState(false)
}
//製作/完成圖片先上傳（含浮水印合成），主圖上傳失敗時刪掉已上傳的製作/完成圖片
async function processGetUploadImages() {
  const [processResult, galleryResult] = await uploadWatermarkImageLists([processList, galleryList], -1)
  let mainImgs: string[]
  try {
    mainImgs = await uploadMultipleImagesToS3(mainImgFile.value ? [mainImgFile.value] : [], {
      bucketName: StorageBucket.images,
      modelId: -1,
      fileNameTitle: 'model_main_img'
    })
  } catch (error) {
    await Promise.all([processList.discard(processResult), galleryList.discard(galleryResult)])
    throw error
  }

  //獲取圖片路徑
  model.main_img = mainImgs[0];
  modelFinishInfo.value.process_imgs = processResult.urls;
  modelFinishInfo.value.gallery = galleryResult.urls;

  return { main_img: model.main_img as string, processResult, galleryResult };
}

function resetAllUploadImageProcess() {
   mainImgFile.value = null
   processList.reset()
   galleryList.reset()
}
</script>
