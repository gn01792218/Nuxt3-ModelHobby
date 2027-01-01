<template>
    <UModal :model-value="!!gift" :ui="{ width: 'w-full sm:max-w-4xl' }" aria-label="預覽節慶禮領取頁" @update:model-value="value => { if (!value) emit('close') }">
        <ModalLayout v-if="gift" title="預覽領取頁" :subtitle="`會員看到：${gift.title}`" icon="i-heroicons-eye" @close="emit('close')">
            <template #actions>
                <UButton :to="`/gift/${gift.slug}`" target="_blank" color="gray" variant="soft" icon="i-heroicons-arrow-top-right-on-square" label="開新分頁" />
            </template>
            <p class="text-sm text-steel-600 dark:text-steel-300">會員看到的標題、說明與禮物選項（活動停用或還沒開始時也能先看）；選項下方的原因就是目前不能領的理由。</p>
            <p v-if="!detail" class="py-6 text-center text-sm text-steel-600 dark:text-steel-300" role="status">{{ loadFailed ? '載入失敗，請關閉後再試一次' : '載入中…' }}</p>
            <!-- 領取頁本身是深色底，預覽照原樣用深色區塊呈現 -->
            <div v-else class="space-y-4 rounded-2xl bg-steel-950 p-4 sm:p-5">
                <div class="space-y-1">
                    <h3 class="text-xl font-black text-ochre-100">{{ detail.title }}</h3>
                    <p v-if="detail.description" class="whitespace-pre-line text-sm text-earth-100">{{ detail.description }}</p>
                    <p class="text-xs text-earth-200">{{ detail.mode === 'one' ? '以下禮物任選一個，選了就不能更換' : '以下禮物一次全部送你' }}・每人限領一次</p>
                </div>
                <FestivalGiftOptionList :options="detail.options" labelledby="gift-preview-title" />
            </div>
        </ModalLayout>
    </UModal>
</template>

<script setup lang="ts">
import useFestivalGiftAPI from '~/composables/api/useFestivalGiftAPI'
import type { AdminFestivalGift, FestivalGiftDetail } from '~/types/festivalGift'

// 站長：不離開後台，直接看會員在領取頁看到的內容
const props = defineProps<{ gift: AdminFestivalGift | null }>()
const emit = defineEmits<{ close: [] }>()
const { getFestivalGiftPreview } = useFestivalGiftAPI()
const detail = ref<FestivalGiftDetail | null>(null)
const loadFailed = ref(false)
watch(() => props.gift?.id, async (id) => {
    detail.value = null
    loadFailed.value = false
    if (!id) return
    const result = await getFestivalGiftPreview(id)
    if (props.gift?.id !== id) return
    detail.value = result
    loadFailed.value = !result
})
</script>
