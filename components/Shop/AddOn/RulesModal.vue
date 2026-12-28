<template>
    <UModal v-model="isOpen" :ui="{ width: 'w-full sm:max-w-xl' }" aria-label="加購規則">
        <ModalLayout title="加購規則" icon="i-heroicons-gift" @close="isOpen = false">
            <ShopAddOnRules class="text-steel-700 dark:text-steel-200" />
            <template #footer>
                <UButton color="primary" label="我知道了" @click="isOpen = false" />
            </template>
        </ModalLayout>
    </UModal>
</template>

<script setup lang="ts">
// 加購規則彈窗：商品頁加購區、加購彈窗、購物車與結帳頁的「加購規則」按鈕共用，不用離開目前頁面
const isOpen = defineModel<boolean>({ default: false })
</script>
