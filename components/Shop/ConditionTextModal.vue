<template>
    <FormModal v-slot="{ requestClose }" v-model="isOpen" :busy="saving" :dirty="isDirty" :ui="{ width: 'sm:max-w-2xl' }">
        <div class="p-4">
            <h2 class="mb-1 text-lg font-bold">商品狀況文字</h2>
            <p class="mb-4 text-sm text-steel-500">依購買紀錄狀態各設定一段，同狀態的商品共用；留空的狀態在商品頁不顯示「商品狀況」。</p>
            <div class="max-h-[60vh] space-y-4 overflow-y-auto">
                <MyFormGroup v-for="status in LISTABLE_STATUSES" :key="status" :label="getStatusLabel(status)">
                    <!-- 同一段文字會顯示在多個商品，不開放插圖 -->
                    <RichTextEditor v-model="form[status]" :model-id="0" :allow-image="false" />
                </MyFormGroup>
            </div>
            <div class="mt-4 flex justify-end gap-3">
                <UButton label="取消" color="gray" variant="outline" :disabled="saving" @click="requestClose" />
                <UButton label="儲存" color="primary" :loading="saving" @click="submit" />
            </div>
        </div>
    </FormModal>
</template>

<script setup lang="ts">
import { getStatusLabel } from "~/utils/modelStatus"
import { LISTABLE_STATUSES } from "~/utils/shopListing"
import type { ModelStatus } from "~/types/model"

const isOpen = defineModel<boolean>({ default: false })

const { loadConditionTexts, getConditionText, saveConditionText } = useListingConditionTexts()
const { sendToast } = useMyToast()

const form = ref<Record<number, string>>({})
const saving = ref(false)

//有修改時點外面不會關閉，改為確認是否放棄（FormModal）
const { isDirty, markClean } = useFormDirty(() => form.value)
watch(isOpen, async (open) => {
    if (!open) return
    await loadConditionTexts()
    form.value = Object.fromEntries(LISTABLE_STATUSES.map(status => [status, getConditionText(status)]))
    markClean()
}, { immediate: true })

async function submit() {
    // 只送出有變動的狀態
    const changed = LISTABLE_STATUSES.filter(status => (form.value[status] ?? '') !== getConditionText(status))
    saving.value = true
    const results = await Promise.all(changed.map(status => saveConditionText(status as ModelStatus, form.value[status] ?? '')))
    saving.value = false
    if (results.some(ok => !ok)) return
    sendToast({ title: '已儲存商品狀況文字', color: 'green', icon: 'i-heroicons-information-circle' })
    isOpen.value = false
}
</script>
