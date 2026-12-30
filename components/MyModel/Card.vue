<template>
  <UCard v-if="!loadSkeleton" class="bg-main-200 h-full">
    <template #header>
      <p>{{ modelData.name_zh }}</p>
      <p>{{ modelData.name_en }}</p>
      <p v-if="modelData.scale">{{ modelData.scale }}</p>
      <ViewCountBadge kind="model" :id="modelData.id" class="text-steel-700" />
      <MyModelStatusAmounts v-if="status !== undefined" :items="getTabStatusAmounts(modelData, status)" />
      <MyModelProfitText v-if="status === ModelStatus.已賣出" :model="modelData" />
    </template>
    <div>
      <div class="w-full h-200px md:h-[250px] cursor-pointer object-contain flex justify-center" @click="navergateToMyModelDetial(modelData.id)">
        <NuxtImg v-if="modelData.main_img" loading="lazy" :modifiers="{rotate: null}" format="webp" sizes="266px md:300px"  :src="getModelMainImagePublicUrl(modelData.main_img)"/>
        <NuxtImg v-else loading="lazy" :modifiers="{rotate: null}" src="/imagePlaceHolder.jpg" sizes="266px md:300px" format="webp" alt="沒有上傳圖片"/>
      </div>
      <p class="text-sm text-gray-500 text-right">類型 : {{ modelData.type }}</p>
      <p class="text-sm text-gray-500 text-right">題材 : {{ modelData.theme }}</p>
    </div>
    <template #footer>
      <div>
        <UButton class="mr-5" icon="i-heroicons-pencil-square" size="sm" color="green" variant="soft" :trailing="false"
          @click="navergateToMyModelDetial(modelData.id)" />
        <UButton 
        icon="i-heroicons-trash-solid" size="sm"
          color="red" variant="solid" :trailing="false" :aria-label="`刪除${modelData.name_zh}`" @click="showDelete = true" />
      </div>
    </template>
    <ConfirmModal
      v-model="showDelete"
      :title="`刪除模型「${modelData.name_zh}」？`"
      description="這個模型的所有購買紀錄、完成資訊與圖片會一併刪除，無法復原。"
      confirm-label="刪除"
      danger
      :loading="deleting"
      @confirm="confirmDelete"
    />
  </UCard>
  <MyModelCardSkeleton v-else />
</template>

<script setup lang="ts">
import { type Model, ModelStatus } from "~/types/model"
import { getTabStatusAmounts } from "~/utils/modelStatus"
import { extractUploadedDescriptionImageFileNames } from "~/utils/extractImageFileNamesFromHtml"
import { StorageBucket } from "~/types/storage"
import useFetchMyModels from "~/composables/api/useMyModelsAPI"

const { loadSkeleton } = useSkeleton()
const { navergateToMyModelDetial, setAllModelList, allModelList } = useMyModel()

const props = defineProps<{
  modelData: Model,
  status?: ModelStatus
}>()
const { getModelMainImagePublicUrl } = useMyModelImg()
const { removeImageFromS3Storage, processRemoveFinishInfoImgs } = useS3()
const { deleteMyModel } = useFetchMyModels()

function fetchDeleteImg() {
  const { modelData } = props
  //刪除mainimg
  if (modelData.main_img) removeImageFromS3Storage({bucketName: StorageBucket.images, url: modelData.main_img})
  //刪除完成資訊的製作圖、完成圖與描述插圖；描述只刪編輯器自己上傳的，貼進描述的其他圖片不刪
  modelData.finish_infos.forEach(info => {
    processRemoveFinishInfoImgs(info.process_imgs || [], info.gallery || [], extractUploadedDescriptionImageFileNames(info.description))
  })
}
const showDelete = ref(false)
const deleting = ref(false)
async function confirmDelete() {
  deleting.value = true
  const deleted = await deleteMyModel(props.modelData.id!)
  deleting.value = false
  showDelete.value = false
  //刪除成功才清 R2 圖片（例如模型還有商品時 server 會擋下，圖片不能先刪）
  if (!deleted) return
  fetchDeleteImg()
  setAllModelList(allModelList.value.filter(model => model.id !== props.modelData.id))
}
</script>