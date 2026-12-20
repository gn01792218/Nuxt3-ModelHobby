<template>
   <main>
      <!-- 新增模型不需要完整清單，放在 gate 外面；失敗重試只由統計板這個 gate 顯示 -->
      <OwnerDataGate skeleton="text">
         <MyModelStatisticsBoard />
      </OwnerDataGate>
      <section class="w-full bg-acent-500 flex justify-end rounded-t-md p-1">
         <div>
            <UButton color="amber" variant="solid" @click="showAddModelPanel = !showAddModelPanel">
               <UIcon name="i-heroicons-plus-circle-16-solid" />
               添加模型
            </UButton>
            <FormModal v-model="showAddModelPanel" :dirty="isAddModelDirty">
            <div class="p-4">
               <div>
                  <MyFormGroup label="中文名稱">
                     <MyInput placeholder="中文名稱" v-model="model.name_zh" />
                  </MyFormGroup>
                  <MyFormGroup label="英文名稱">
                     <MyInput placeholder="英文名稱" v-model="model.name_en" />
                  </MyFormGroup>
                  <MyFormGroup label="展示名稱">
                     <MyInput placeholder="展示名稱（未填則顯示中文名稱）" v-model="model.display_name" />
                  </MyFormGroup>
                  <MyFormGroup label="品牌">
                     <MySelect v-model="model.brand" :options="brandOptions" placeholder="選擇品牌" />
                  </MyFormGroup>
                  <MyFormGroup label="類型">
                     <MySelect v-model="model.type" :options="typeOptions" placeholder="選擇類型" />
                  </MyFormGroup>
                  <MyFormGroup label="比例">
                     <MySelect v-model="model.scale" :options="scaleOptions" placeholder="選擇比例" />
                  </MyFormGroup>
                  <MyFormGroup label="題材">
                     <MySelect v-model="model.theme" :options="themeOptions" placeholder="選擇題材" />
                  </MyFormGroup>
                  <MyFormGroup label="產品編號">
                     <MyInput placeholder="產品編號" v-model="model.article_number" />
                  </MyFormGroup>
                  <MyFormGroup label="封面圖片">
                     <input type="file" id="model_main_img"
                        @change="async (e) => main_img_file =await handleUploadMutipleImgs(e, toRef(preview_main_Img))">
                     <NuxtImg v-show="preview_main_Img[0]" format="webp" width="200" :src="preview_main_Img[0]"
                        alt="預覽圖" />
                  </MyFormGroup>
                  <UDivider label="模型尺寸資訊" />
                  <MyFormGroup label="選擇尺吋單位">
                     <MySelect v-model="modelSize.unit" :options="sizeUnitOptions" placeholder="選擇尺吋單位" />
                  </MyFormGroup>
                  <MyFormGroup label="長度">
                     <MyInput type="number" step="0.0001" placeholder="長度" v-model="modelSize.length" />
                  </MyFormGroup>
                  <MyFormGroup label="寬度">
                     <MyInput type="number" step="0.0001" placeholder="寬度" v-model="(modelSize.width)" />
                  </MyFormGroup>
                  <MyFormGroup label="高度">
                     <MyInput type="number" step="0.0001" placeholder="高度" v-model="(modelSize.height)" />
                  </MyFormGroup>
                  <UDivider label="購買訊息" />
                  <MyFormGroup label="選擇狀態">
                     <ModelStatusSelect v-model="modelPurchaseInfo.status" />
                  </MyFormGroup>
                  <MyFormGroup label="購買平台">
                     <MySelect v-model="modelPurchaseInfo.e_commerce_name" :options="ecommerceOptions" placeholder="選擇購買平台" />
                  </MyFormGroup>
                  <MyFormGroup label="幣種">
                     <MySelect v-model="modelPurchaseInfo.currency" :options="currencyOptions" placeholder="選擇幣種" />
                  </MyFormGroup>
                  <MyFormGroup label="價格">
                     <div class="flex gap-2">
                        <MyInput type="number" step="0.0001" placeholder="價格" v-model="(modelPurchaseInfo.price)" />
                        <MyInput v-if="modelPurchaseInfo.currency === Currency.RMB" type="number"
                           placeholder="匯率(留空使用預設匯率)" v-model="modelPurchaseInfo.exchangeRate" />
                     </div>
                  </MyFormGroup>
                  <MyFormGroup label="賣出價格">
                     <MyInput type="number" step="0.0001" placeholder="賣出價格" v-model="(modelPurchaseInfo.sellingPrice)" />
                  </MyFormGroup>
                  <MyFormGroup label="賣出幣種">
                     <MySelect v-model="modelPurchaseInfo.sellingCurrency" :options="currencyOptions" placeholder="選擇幣種" />
                  </MyFormGroup>
                  <MyFormGroup label="數量">
                     <MyInput type="number" placeholder="數量" v-model="(modelPurchaseInfo.amount)" />
                  </MyFormGroup>
                  <MyFormGroup label="店家名稱">
                     <MyInput placeholder="店家名稱" v-model="modelPurchaseInfo.shop_name" />
                  </MyFormGroup>
                  <MyFormGroup label="購買日期">
                     <VDatePicker v-model="modelPurchaseInfo.purchase_date" />
                     <TimeFormator v-if="modelPurchaseInfo.purchase_date" :date="modelPurchaseInfo.purchase_date" />
                  </MyFormGroup>
                  <MyFormGroup label="賣出日期">
                     <VDatePicker v-model="modelPurchaseInfo.sellingDate" />
                     <TimeFormator v-if="modelPurchaseInfo.sellingDate" :date="modelPurchaseInfo.sellingDate" />
                  </MyFormGroup>
                  <UDivider label="完成資訊" />
                  <MyFormGroup label="完成日期">
                     <VDatePicker v-model="modelFinishInfo.finished_date" />
                     <TimeFormator v-if="modelFinishInfo.finished_date" :date="modelFinishInfo.finished_date" />
                  </MyFormGroup>
                  <MyFormGroup label="製作圖片">
                     <input type="file" id="model_process_imgs" @change="async (e) => {
                        process_imgs_file_list =await handleUploadMutipleImgs(e, ref(previewProcessImgs))
                        previewProcessImgs.length = 0
                     }" multiple>
                     <div v-for="img in previewProcessImgs" :key="img">
                        <NuxtImg format="webp" width="200" :src="img" alt="預覽圖" />
                     </div>
                  </MyFormGroup>
                  <MyFormGroup label="完成圖片">
                     <input type="file" id="model_finished_imgs" @change="async (e) => {
                        gallery_imgs_file_list =await handleUploadMutipleImgs(e, ref(previewGalleryImgs))
                        previewGalleryImgs.length = 0
                     }" multiple>
                     <div v-for="img in previewGalleryImgs" :key="img">
                        <NuxtImg format="webp" width="200" :src="img" alt="預覽圖" />
                     </div>
                  </MyFormGroup>
               </div>
               <UButton class="ml-auto block" label="確認" color="primary" @click="fetchAddMyModel" />
            </div>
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
   ModelStatus,
   SizeUnit,
   Ecommerce,
   Currency,
   ModelBrand,
   ModelType,
   ModelScale,
   ModelTheme
} from "~/types/model"
import {
   type CreatePurchaseInfoRequest
} from "~/types/purchaseInfo"
import { type ModelFinishInfo } from "~/types/finishInfo"
import { StorageBucket } from "~/types/storage"
import { useMyModelStore } from '~/store/useMyModelStore'

const { fetchALlModels } = useFetchMyModels()
const { handleUploadMutipleImgs } = useUploadImage()
const { addMyModel, addMyModelsSize, addMyModelFinishInfo } = useMyModelsAPI()
const {
   unStockInModels,
   unFinishedModels,
   finishedModels,
   selledModels,
} = storeToRefs(useMyModelStore())

const { setLoadingState } = useMyModelStore()
const { uploadMultipleImagesToS3, removeImageFromS3Storage, processRemoveFinishInfoImgs } = useS3()
const { user } = useUser()

const showAddModelPanel = ref(false)
const modelSize = ref<ModelSize>({
   unit: SizeUnit.MM,
   width: 0,
   length: 0,
   height: 0
})
const modelPurchaseInfo = ref<CreatePurchaseInfoRequest>({
   status: ModelStatus.未入庫,
   e_commerce_name: Ecommerce.淘寶,
   currency: Currency.RMB,
   price: 0,
   exchangeRate: null,
   sellingPrice:0,
   sellingCurrency: Currency.TW,
   amount: 1
})
const modelFinishInfo = ref<Partial<ModelFinishInfo>>({
   process_imgs: [],
   gallery: []
})
const model = reactive<Model>({
   name_zh: '',
   name_en: '',
   display_name: '',
   userId: '',
   scale: ModelScale.S72,
   theme: ModelTheme.其他
})
const preview_main_Img = ref<string[]>([])
const previewProcessImgs = ref<string[]>([])
const previewGalleryImgs = ref<string[]>([])
const main_img_file = ref<FileList | null>(null)
const process_imgs_file_list = ref<FileList | null>(null)
const brandOptions = Object.values(ModelBrand)
const typeOptions = Object.values(ModelType)
const scaleOptions = Object.values(ModelScale)
const themeOptions = Object.values(ModelTheme)
const sizeUnitOptions = [SizeUnit.MM, SizeUnit.CM]
const ecommerceOptions = Object.values(Ecommerce)
const currencyOptions = [Currency.RMB, Currency.TW]
const gallery_imgs_file_list = ref<FileList | null>(null)

//有修改時點外面不會關閉，改為確認是否放棄（FormModal）
const { isDirty: isAddModelDirty, markClean: markAddModelClean } = useFormDirty(() => [
   model, modelSize.value, modelPurchaseInfo.value, modelFinishInfo.value.finished_date,
   main_img_file.value, process_imgs_file_list.value, gallery_imgs_file_list.value,
])
watch(showAddModelPanel, (open) => { if (open) markAddModelClean() })

async function fetchAddMyModel() {
   setLoadingState(true)
   if (!user.value) return alert('請先登入會員')
   //先處理圖片
   const {main_img, process_imgs, gallery} = await processGetUploadImages()
   model.userId = user.value?.id //紀錄userId
   //模型與購買明細一起建立，購買明細失敗時模型也不會被建立；fetchApiBase 失敗時回傳 null（錯誤訊息已由它跳出）
   const myModel = await addMyModel(model, modelPurchaseInfo.value).catch(() => null)
   if(!myModel){
      //模型沒建立成功，刪除這次流程上傳的圖片，避免留下孤兒檔
      if (main_img) await removeImageFromS3Storage({bucketName: StorageBucket.images, url:main_img})
      await processRemoveFinishInfoImgs(process_imgs, gallery)
      return setLoadingState(false)
   }
   //添加尺寸
   await Promise.allSettled([addMyModelsSize(myModel.id, modelSize.value)])
   //添加完成資訊；失敗時刪除這次上傳的完成照
   const finishInfo = await addMyModelFinishInfo(myModel.id, modelFinishInfo.value).catch(() => null)
   if(!finishInfo) await processRemoveFinishInfoImgs(process_imgs, gallery)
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
async function processGetUploadImages() {
  const [mainImgs, processImgs, gallery] = await Promise.all([
    uploadMultipleImagesToS3(main_img_file.value!, {
      bucketName: StorageBucket.images,
      modelId: -1,
      fileNameTitle: 'model_main_img'
    }),
    uploadMultipleImagesToS3(process_imgs_file_list.value!, {
      bucketName: StorageBucket.model_finish_info_images,
      modelId: -1,
      fileNameTitle: 'model_process_img'
    }),
    uploadMultipleImagesToS3(gallery_imgs_file_list.value!, {
      bucketName: StorageBucket.model_finish_info_images,
      modelId: -1,
      fileNameTitle: 'model_gallery_img'
    })
  ]);

  //獲取圖片路徑
  model.main_img = mainImgs[0];
  modelFinishInfo.value.process_imgs = processImgs;
  modelFinishInfo.value.gallery = gallery;

  return {
    main_img: model.main_img as string,
    process_imgs: modelFinishInfo.value.process_imgs as string[],
    gallery: modelFinishInfo.value.gallery as string[]
  };
}

function resetAllUploadImageProcess() {
   preview_main_Img.value.length = 0
   main_img_file.value = null
   process_imgs_file_list.value = null
   gallery_imgs_file_list.value = null
   previewProcessImgs.value.length = 0
   previewGalleryImgs.value.length = 0
}
</script>
