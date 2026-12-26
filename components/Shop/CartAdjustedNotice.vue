<template>
    <UAlert v-if="notices.length" color="ochre" variant="subtle" icon="i-heroicons-exclamation-triangle"
        :close-button="{ icon: 'i-heroicons-x-mark-20-solid', color: 'gray', variant: 'link' }" @close="notices = []">
        <template #description>
            <p v-for="(notice, index) in notices" :key="index">{{ notice }}</p>
        </template>
    </UAlert>
</template>

<script setup lang="ts">
// 購物車商品被移除或調降數量時的提示（一則一行，文字由 getCartAdjustedNotices 產生），按關閉清空
const notices = defineModel<string[]>({ required: true })
</script>
