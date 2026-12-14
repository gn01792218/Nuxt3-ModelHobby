<template>
    <section>
        <div>
            <p>
                長{{ currentModel?.size?.length ? currentModel?.size.length : '?' }}{{ currentModel?.size?.unit }}
            </p>
            <p>
                寬{{ currentModel?.size?.width ? currentModel?.size.width : '?' }}{{ currentModel?.size?.unit }}
            </p>
            <p>
                高{{ currentModel?.size?.height ? currentModel?.size.height : '?' }}{{ currentModel?.size?.unit }}
            </p>
        </div>
        <div>
            <UButton label="修改" color="primary" @click="showEditPanelHandel(currentModel?.size!)" />
            <FormModal v-model="showEditPanel" :dirty="isDirty">
            <div class="p-4">
                <MyFormGroup label="單位">
                    <MySelect v-model="editSize.unit" :options="unitOptions" placeholder="選擇單位" />
                </MyFormGroup>
                <MyFormGroup label="長">
                    <MyInput type="number" placeholder="長" v-model="editSize.length" />
                </MyFormGroup>
                <MyFormGroup label="寬">
                    <MyInput type="number" placeholder="寬" v-model="editSize.width" />
                </MyFormGroup>
                <MyFormGroup label="高">
                    <MyInput type="number" placeholder="高" v-model="editSize.height" />
                </MyFormGroup>
                <UButton v-if="!modelSize" label="新增Size資料" color="primary" @click="fetchAddModelSize" />
                <UButton v-show="modelSize" class="mr-5" label="確認修改" color="primary" @click="fetchUpdateSize" />
                <UButton v-show="modelSize" label="重置資料" color="secondary" variant="outline" @click="setOriginData(modelSize!)" />
            </div>
            </FormModal>
        </div>
    </section>
</template>

<script setup lang="ts">
import useMyModelsAPI from "~/composables/api/useMyModelsAPI"
import { type ModelSize, SizeUnit, type Model } from "~/types/model"
import { useMyModelStore } from '~/store/useMyModelStore';

const props = defineProps<{
    currentModel: Model
}>()
const { setLoadingState } = useMyModelStore()
const { updateMyModelsSize, addMyModelsSize } = useMyModelsAPI()
const showEditPanel = ref(false)
const modelSize = ref<ModelSize>()
const editSize = ref<ModelSize>({
    unit: SizeUnit.MM,
    width: 0,
    height: 0,
    length: 0
})
const unitOptions = [SizeUnit.MM, SizeUnit.CM]

async function fetchUpdateSize() {
    await saveSize(() => updateMyModelsSize(props.currentModel.id, editSize.value))
}

async function fetchAddModelSize(){
    await saveSize(() => addMyModelsSize(props.currentModel.id, editSize.value))
}

// 失敗時 API 回傳 null（錯誤訊息已跳出），保留原本的尺寸、面板維持開啟讓使用者修正
async function saveSize(request: () => Promise<ModelSize | null>) {
    setLoadingState(true)
    const size = await request()
    setLoadingState(false)
    if (!size) return
    props.currentModel.size = size
    modelSize.value = size
    showEditPanel.value = false
}

// 複製一份再編輯，避免還沒儲存就改到畫面上的尺寸
function setOriginData(modelSize:ModelSize) {
    editSize.value = { ...modelSize }
}

//有修改時點外面不會關閉，改為確認是否放棄（FormModal）
const { isDirty, markClean } = useFormDirty(() => editSize.value)

function showEditPanelHandel(size:ModelSize) {
    showEditPanel.value = !showEditPanel.value
    if(props.currentModel?.size) modelSize.value = props.currentModel?.size
    setOriginData(size)
    markClean()
}
</script>