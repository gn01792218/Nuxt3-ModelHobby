<template>
    <FormModal v-slot="{ requestClose }" v-model="isOpen" :busy="saving" :dirty="isDirty">
        <div class="p-4 space-y-3">
            <h2 class="text-lg font-bold">{{ template ? '編輯常用訊息' : '新增常用訊息' }}</h2>
            <MyFormGroup label="名稱（選擇時顯示）">
                <MyInput v-model="form.title" placeholder="例如：包裝方式、面交說明" />
            </MyFormGroup>
            <MyFormGroup label="內容">
                <!-- 範本內容會被複製到多個商品，不開放插圖，避免刪除商品時把共用圖片一起清掉 -->
                <RichTextEditor v-model="form.content" :model-id="0" :allow-image="false" />
            </MyFormGroup>
            <div class="flex justify-end gap-3 pt-2">
                <UButton label="取消" color="gray" variant="outline" :disabled="saving" @click="requestClose" />
                <UButton label="儲存" color="primary" :loading="saving" @click="submit" />
            </div>
        </div>
    </FormModal>
</template>

<script setup lang="ts">
import type { ListingTemplate, ListingTemplateRequest } from "~/types/shop"

// template 有值為編輯，沒有為新增
const props = defineProps<{
    template?: ListingTemplate | null
}>()
const emit = defineEmits<{ saved: [template: ListingTemplate] }>()
const isOpen = defineModel<boolean>({ default: false })

const { saveTemplate } = useListingTemplates()
const { sendToast } = useMyToast()

const form = ref<ListingTemplateRequest>({ title: '', content: '' })
const saving = ref(false)

//有修改時點外面不會關閉，改為確認是否放棄（FormModal）
const { isDirty, markClean } = useFormDirty(() => form.value)
watch(isOpen, (open) => {
    if (!open) return
    form.value = { title: props.template?.title ?? '', content: props.template?.content ?? '' }
    markClean()
}, { immediate: true })

async function submit() {
    if (!form.value.title.trim()) return sendToast({ title: '請輸入名稱', color: 'red' })
    saving.value = true
    const saved = await saveTemplate(form.value, props.template?.id)
    saving.value = false
    if (!saved) return
    sendToast({ title: '已儲存常用訊息', color: 'green', icon: 'i-heroicons-information-circle' })
    emit('saved', saved)
    isOpen.value = false
}
</script>
