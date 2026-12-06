<template>
    <UButton label="新增完成資料" color="primary" @click="processAddFinishInfo" />
    <section v-for="finish_info in currentModel?.finish_infos" :key="finish_info.id">
        <div>
            <p>{{ finish_info.title }}</p>
            <RichTextViewer :content="finish_info.description" />
            <p>
                完成日期 : <TimeFormator v-if="finish_info.finished_date" :date="finish_info.finished_date" /><span v-else>?????</span>
            </p>
            <div>
                製作過程圖片
                <ul v-for="img in finish_info?.process_imgs" :key="img">
                    <li>
                        <NuxtImg loading="lazy" :modifiers="{rotate: null}" class="object-cover" format="webp" width="300" :src="getModelFinishImagePublicUrl(img)"/>
                    </li>
                </ul>
            </div>
            <div>
                完成圖片
                <ul v-for="img in finish_info?.gallery" :key="img">
                    <li>
                        <NuxtImg loading="lazy" :modifiers="{rotate: null}" class="object-cover" format="webp" width="300" :src="getModelFinishImagePublicUrl(img)"/>
                    </li>
                </ul>
            </div>
        </div>
        <div>
            <UButton class="mr-2" label="修改" color="primary" @click="processUpdateFinishInfo(finish_info)" />
            <UButton label="刪除" color="red" variant="outline" @click="fetchDeleteFinishInfo(finish_info.id)" />
        </div>
    </section>
    <!-- 修改面板只放一個，依目前選的完成資訊重新掛載（key），避免每筆各有一個面板卻共用開關而同時打開 -->
    <ModelDetialFinishInfoUpdate v-if="updateFinishInfo" :key="updateFinishInfo.id" :is-open="openUpdatePanel" :model-id="modelId" :finish-info="updateFinishInfo"
        :purchase-infos="currentModel.purchase_infos ?? []" :finish-infos="currentModel.finish_infos ?? []"
        @close="openUpdatePanel = false"  @success="onUpdateFinishInfoSuccess" />
    <ModelDetialFinishInfoCreate :is-open="openCreatePanel" :model-id="modelId"
        :purchase-infos="currentModel.purchase_infos ?? []" :finish-infos="currentModel.finish_infos ?? []"
        @close="openCreatePanel = false" @success="onCreateFinishInfoSuccess" />
</template>

<script setup lang="ts">
import useMyModelsAPI from "~/composables/api/useMyModelsAPI"
import { type Model } from "~/types/model"
import { type ModelFinishInfo } from "~/types/finishInfo"
import { useMyModelStore } from '~/store/useMyModelStore';

const props = defineProps<{
    modelId: number,
    currentModel: Model
}>()

const { setLoadingState } = useMyModelStore()
const { deleteMyModelFinishInfo } = useMyModelsAPI()
const { getModelFinishImagePublicUrl } = useMyModelImg()
const { processRemoveFinishInfoImgs } = useS3()

// 以下是修改面板的資訊
const openCreatePanel = ref(false)
const openUpdatePanel = ref(false)
const updateFinishInfo = ref<ModelFinishInfo | null>(null)

async function processAddFinishInfo() {
    openCreatePanel.value = true
}
async function processUpdateFinishInfo(updateTarget:ModelFinishInfo) {
    //先換目標再打開：面板依 key 重新掛載，掛載時就是開啟狀態
    updateFinishInfo.value = updateTarget
    openUpdatePanel.value = true
}
async function fetchDeleteFinishInfo(id: number) {
    setLoadingState(true)
    const deleteFinishInfo = await deleteMyModelFinishInfo(id)
    //失敗時錯誤訊息由 API 層 toast，圖片不能刪
    if (!deleteFinishInfo) return setLoadingState(false)
    //描述圖片只刪編輯器自己上傳的，貼進描述的其他圖片不刪
    processRemoveFinishInfoImgs(deleteFinishInfo.process_imgs, deleteFinishInfo.gallery, extractUploadedDescriptionImageFileNames(deleteFinishInfo.description));
    const deleteIndex = props.currentModel?.finish_infos?.findIndex((info: ModelFinishInfo) => info.id === deleteFinishInfo.id)
    if (deleteIndex! >= 0) props.currentModel?.finish_infos?.splice(deleteIndex!, 1)
    applyFinishInfoPurchaseInfoIds(props.currentModel?.purchase_infos ?? [], deleteFinishInfo.id, []) //資料庫已自動清空對應
    if (updateFinishInfo.value?.id === deleteFinishInfo.id) updateFinishInfo.value = null
    setLoadingState(false)
}

//存檔成功後同步本地購買紀錄的對應（購買紀錄卡片、上架提醒都讀 finishInfoId）
async function onCreateFinishInfoSuccess(finish_info: ModelFinishInfo, purchaseInfoIds: number[]) {
    props.currentModel.finish_infos.push(finish_info)
    applyFinishInfoPurchaseInfoIds(props.currentModel.purchase_infos ?? [], finish_info.id, purchaseInfoIds)
    openCreatePanel.value = false
    setLoadingState(false)
}
async function onUpdateFinishInfoSuccess(purchaseInfoIds: number[]) {
    if (updateFinishInfo.value) applyFinishInfoPurchaseInfoIds(props.currentModel.purchase_infos ?? [], updateFinishInfo.value.id, purchaseInfoIds)
    openUpdatePanel.value = false
    setLoadingState(false)
}
</script>