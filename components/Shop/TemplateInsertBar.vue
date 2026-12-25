<template>
    <!-- 常用訊息範本列：點範本名稱把內容插入描述，鉛筆編輯、新增範本；單筆與批次上架彈窗共用 -->
    <div class="mb-2 flex flex-wrap items-center gap-1">
        <span class="text-xs text-steel-600 dark:text-steel-300">插入常用訊息：</span>
        <UButtonGroup v-for="template in templates" :key="template.id" size="2xs">
            <UButton :label="template.title" color="gray" @click="emit('insert', template.content)" />
            <UButton icon="i-heroicons-pencil-square" color="gray" title="編輯" @click="openTemplateEditor(template)" />
        </UButtonGroup>
        <UButton size="2xs" icon="i-heroicons-plus" label="新增" color="primary" variant="soft" @click="openTemplateEditor(null)" />
        <ShopTemplateEditorModal v-model="showTemplateEditor" :template="editingTemplate" />
    </div>
</template>

<script setup lang="ts">
import type { ListingTemplate } from "~/types/shop"

const emit = defineEmits<{ insert: [content: string] }>()

const { templates, loadTemplates } = useListingTemplates()
const showTemplateEditor = ref(false)
const editingTemplate = ref<ListingTemplate | null>(null)
onMounted(() => loadTemplates())

function openTemplateEditor(template: ListingTemplate | null) {
    editingTemplate.value = template
    showTemplateEditor.value = true
}
</script>
