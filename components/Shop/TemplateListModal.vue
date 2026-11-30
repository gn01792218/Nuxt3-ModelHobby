<template>
    <UModal v-model="isOpen" :ui="{ width: 'sm:max-w-2xl' }">
        <div class="p-4">
            <div class="mb-2 flex items-center justify-between gap-2">
                <h2 class="text-lg font-bold">常用訊息</h2>
                <UButton size="xs" icon="i-heroicons-plus" label="新增" color="primary" @click="openEditor(null)" />
            </div>
            <p class="mb-3 text-sm text-steel-500">上架時可在商品描述點選插入，插入的是一份複本，之後修改或刪除範本不會影響已上架的商品。</p>
            <div v-if="!templates.length" class="rounded-md bg-steel-100 p-4 text-sm text-steel-500">還沒有常用訊息</div>
            <div class="max-h-[60vh] space-y-3 overflow-y-auto">
                <div v-for="template in templates" :key="template.id" class="rounded-md p-3 ring-1 ring-steel-200">
                    <div class="mb-2 flex items-center justify-between gap-2">
                        <TruncateText class="font-bold" :text="template.title" />
                        <div class="flex shrink-0 gap-2">
                            <UButton size="xs" label="編輯" color="primary" variant="outline" @click="openEditor(template)" />
                            <UButton size="xs" label="刪除" color="red" variant="outline" @click="deleteTarget = template" />
                        </div>
                    </div>
                    <RichTextViewer :content="template.content" class="max-h-32 overflow-hidden text-sm" />
                </div>
            </div>
            <div class="mt-4 flex justify-end">
                <UButton label="關閉" color="gray" variant="outline" @click="isOpen = false" />
            </div>
        </div>
        <ShopTemplateEditorModal v-model="showEditor" :template="editingTemplate" />
        <ConfirmModal
            :model-value="!!deleteTarget"
            title="刪除常用訊息"
            :description="`確定要刪除「${deleteTarget?.title ?? ''}」？已上架商品的描述不受影響。`"
            confirm-label="刪除"
            danger
            :loading="deleting"
            @update:model-value="(open) => { if (!open) deleteTarget = null }"
            @confirm="confirmDelete"
        />
    </UModal>
</template>

<script setup lang="ts">
import type { ListingTemplate } from "~/types/shop"

const isOpen = defineModel<boolean>({ default: false })

const { templates, loadTemplates, removeTemplate } = useListingTemplates()
const { sendToast } = useMyToast()

const showEditor = ref(false)
const editingTemplate = ref<ListingTemplate | null>(null)
const deleteTarget = ref<ListingTemplate | null>(null)
const deleting = ref(false)

watch(isOpen, (open) => { if (open) loadTemplates() })

function openEditor(template: ListingTemplate | null) {
    editingTemplate.value = template
    showEditor.value = true
}

async function confirmDelete() {
    if (!deleteTarget.value) return
    deleting.value = true
    const ok = await removeTemplate(deleteTarget.value.id)
    deleting.value = false
    if (!ok) return
    deleteTarget.value = null
    sendToast({ title: '已刪除常用訊息', color: 'green', icon: 'i-heroicons-information-circle' })
}
</script>
