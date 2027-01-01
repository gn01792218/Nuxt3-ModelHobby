<template>
    <UModal :model-value="!!gift" :ui="{ width: 'w-full sm:max-w-2xl' }" aria-label="節慶禮領取紀錄" @update:model-value="value => { if (!value) emit('close') }">
        <ModalLayout v-if="gift" :title="gift.name" :subtitle="`會員看到：${gift.title}`" icon="i-heroicons-sparkles" @close="emit('close')">
            <p v-if="!claims" class="py-6 text-center text-sm text-steel-600 dark:text-steel-300" role="status">{{ loadFailed ? '載入失敗，請關閉後再試一次' : '載入中…' }}</p>
            <p v-else-if="!claims.length" class="text-sm text-steel-600 dark:text-steel-300">還沒有人領取。</p>
            <ul v-else class="divide-y divide-steel-200 text-sm dark:divide-steel-700">
                <li v-for="claim in claims" :key="claim.id" class="py-2">
                    <TruncateText :text="claim.nickname ? `${claim.nickname}（${claim.email}）` : claim.email" class="font-bold text-steel-800 dark:text-steel-100" />
                    <span class="block text-xs text-steel-600 dark:text-steel-300">{{ formatMemberDate(claim.createdAt) }} 領取：{{ claim.items.join('、') || '無' }}</span>
                </li>
            </ul>
        </ModalLayout>
    </UModal>
</template>

<script setup lang="ts">
import useFestivalGiftAPI from '~/composables/api/useFestivalGiftAPI'
import type { AdminFestivalGift, AdminFestivalGiftClaim } from '~/types/festivalGift'
import { formatMemberDate } from '~/utils/member'

// 站長：節慶禮誰領了什麼（含 Email，只給站長看）
const props = defineProps<{ gift: AdminFestivalGift | null }>()
const emit = defineEmits<{ close: [] }>()
const { getFestivalGiftClaims } = useFestivalGiftAPI()
const claims = ref<AdminFestivalGiftClaim[] | null>(null)
const loadFailed = ref(false)
watch(() => props.gift?.id, async (id) => {
    claims.value = null
    loadFailed.value = false
    if (!id) return
    const result = await getFestivalGiftClaims(id)
    if (props.gift?.id !== id) return
    claims.value = result
    loadFailed.value = !result
})
</script>
