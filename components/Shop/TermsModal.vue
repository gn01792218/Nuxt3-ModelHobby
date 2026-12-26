<template>
    <UModal v-model="isOpen" :ui="{ width: 'w-full sm:max-w-2xl' }" aria-label="服務條款">
        <ModalLayout title="服務條款" icon="i-heroicons-document-text" @close="isOpen = false">
            <ShopTermsContent new-tab-links class="text-steel-700 dark:text-steel-200" />
            <template #footer>
                <UButton color="gray" variant="outline" label="關閉" @click="isOpen = false" />
                <UButton color="primary" label="我同意" @click="agree" />
            </template>
        </ModalLayout>
    </UModal>
</template>

<script setup lang="ts">
// 結帳頁的服務條款彈窗：按「我同意」通知外層勾選同意框並關閉，不用離開結帳頁
const isOpen = defineModel<boolean>({ default: false })
const emit = defineEmits<{ agree: [] }>()

function agree() {
    emit('agree')
    isOpen.value = false
}
</script>
