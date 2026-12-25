<template>
    <section>
        <SectionTitle :title="`完成資訊（${finishInfos.length}）`" icon="i-heroicons-flag">
            <template #actions>
                <UButton label="新增" icon="i-heroicons-plus" color="primary" aria-label="新增完成資訊" @click="openEdit(null)" />
            </template>
        </SectionTitle>
        <p v-if="!finishInfos.length" class="py-8 text-center text-steel-300">還沒有完成資訊</p>
        <div v-else class="space-y-4">
            <ModelDetialFinishInfoCard
                v-for="(finishInfo, index) in finishInfos"
                :key="finishInfo.id"
                :finish-info="finishInfo"
                :label="getFinishInfoLabel(finishInfo, index)"
                :purchase-infos="currentModel.purchase_infos ?? []"
                @edit="openEdit(finishInfo)"
                @delete="openDelete(finishInfo, index)"
            />
        </div>

        <ModelDetialFinishInfoEditModal
            v-model="showEdit"
            :model-id="modelId"
            :source="editSource"
            :purchase-infos="currentModel.purchase_infos ?? []"
            :finish-infos="finishInfos"
            @saved="onSaved"
        />
        <ConfirmModal
            v-model="showDelete"
            :title="`刪除完成資訊「${deleteTarget?.label ?? ''}」？`"
            description="製作圖片、完成圖片與描述裡上傳的插圖會一併刪除，無法復原。"
            confirm-label="刪除"
            danger
            :loading="deleting"
            @confirm="confirmDelete"
        />
    </section>
</template>

<script setup lang="ts">
import useMyModelsAPI from "~/composables/api/useMyModelsAPI"
import type { Model } from "~/types/model"
import type { ModelFinishInfo } from "~/types/finishInfo"
import { applyFinishInfoPurchaseInfoIds, getFinishInfoLabel } from "~/utils/finishInfo"
import { upsertItemsById } from "~/utils/replaceItemById"

const props = defineProps<{
    modelId: number
    currentModel: Model
}>()

const { deleteMyModelFinishInfo } = useMyModelsAPI()
const { processRemoveFinishInfoImgs } = useS3()
const { sendToast } = useMyToast()
const finishInfos = computed(() => props.currentModel.finish_infos ?? [])

//新增／修改（source 為 null 是新增）
const showEdit = ref(false)
const editSource = ref<ModelFinishInfo | null>(null)
function openEdit(finishInfo: ModelFinishInfo | null) {
    editSource.value = finishInfo
    showEdit.value = true
}
//存檔成功後同步本地完成資訊與購買紀錄的對應（購買紀錄卡片、上架提醒都讀 finishInfoId）
function onSaved(finishInfo: ModelFinishInfo, purchaseInfoIds: number[]) {
    upsertItemsById(props.currentModel.finish_infos, [finishInfo])
    applyFinishInfoPurchaseInfoIds(props.currentModel.purchase_infos ?? [], finishInfo.id, purchaseInfoIds)
}

const showDelete = ref(false)
const deleteTarget = ref<{ id: number, label: string }>() //關閉動畫期間保留，標題才不會變空白
const deleting = ref(false)
function openDelete(finishInfo: ModelFinishInfo, index: number) {
    deleteTarget.value = { id: finishInfo.id, label: getFinishInfoLabel(finishInfo, index) }
    showDelete.value = true
}
async function confirmDelete() {
    if (!deleteTarget.value) return
    deleting.value = true
    const deleted = await deleteMyModelFinishInfo(deleteTarget.value.id)
    deleting.value = false
    showDelete.value = false
    //失敗時錯誤訊息由 API 層 toast，圖片不能刪
    if (!deleted) return
    //描述圖片只刪編輯器自己上傳的，貼進描述的其他圖片不刪
    processRemoveFinishInfoImgs(deleted.process_imgs, deleted.gallery, extractUploadedDescriptionImageFileNames(deleted.description))
    const index = finishInfos.value.findIndex(info => info.id === deleted.id)
    if (index >= 0) props.currentModel.finish_infos.splice(index, 1)
    applyFinishInfoPurchaseInfoIds(props.currentModel.purchase_infos ?? [], deleted.id, []) //資料庫已自動清空對應
    sendToast({ title: '已刪除完成資訊', color: 'green', icon: 'i-heroicons-information-circle' })
}
</script>
