<template>
    <UModal :model-value="!!gift" :ui="{ width: 'w-full sm:max-w-2xl' }" aria-label="節慶禮領取紀錄" @update:model-value="value => { if (!value) emit('close') }">
        <ModalLayout v-if="gift" :title="gift.name" :subtitle="`會員看到：${gift.title}`" icon="i-heroicons-sparkles" @close="emit('close')">
            <p v-if="!claims" class="py-6 text-center text-sm text-steel-600 dark:text-steel-300" role="status">{{ loadFailed ? '載入失敗，請關閉後再試一次' : '載入中…' }}</p>
            <p v-else-if="!claims.length" class="text-sm text-steel-600 dark:text-steel-300">還沒有人領取。</p>
            <template v-else>
                <!-- 從選項的「已領 N」打開時只列出領了這個選項的紀錄，可切回全部 -->
                <p v-if="filterOption" class="mb-2 flex flex-wrap items-center gap-2 text-sm text-steel-700 dark:text-steel-200" role="status">
                    <span>只看領了「{{ filterOption.label }}」的 {{ shownClaims.length }} 人（共 {{ claims.length }} 人領取）</span>
                    <UButton size="2xs" color="gray" variant="soft" label="看全部" @click="filterKey = null" />
                </p>
                <ul class="divide-y divide-steel-200 text-sm dark:divide-steel-700">
                    <li v-for="claim in shownClaims" :key="claim.id" class="py-2">
                        <!-- 名稱連到會員管理並直接打開這位會員的詳細資料 -->
                        <p class="flex min-w-0 items-baseline gap-2">
                            <NuxtLink :to="{ path: '/User/MyModel/Members', query: { member: claim.userId } }" class="min-w-0 max-w-[60%] font-bold text-main-700 underline underline-offset-2 dark:text-main-300">
                                <TruncateText :text="getMemberDisplayName(claim.nickname, claim.accountName, '（未設定名稱）')" />
                            </NuxtLink>
                            <TruncateText :text="claim.email" class="min-w-0 text-xs text-steel-600 dark:text-steel-300" />
                        </p>
                        <span class="block text-xs text-steel-600 dark:text-steel-300">{{ formatMemberDate(claim.createdAt) }} 領取：{{ claim.items.join('、') || '無' }}</span>
                    </li>
                </ul>
            </template>
        </ModalLayout>
    </UModal>
</template>

<script setup lang="ts">
import useFestivalGiftAPI from '~/composables/api/useFestivalGiftAPI'
import type { AdminFestivalGift, AdminFestivalGiftClaim } from '~/types/festivalGift'
import { formatMemberDate, getMemberDisplayName } from '~/utils/member'

// 站長：節慶禮誰領了什麼（會員名稱、Email，只給站長看）；名稱依暱稱 → 登入帳號名稱顯示，點了到會員管理打開這位會員
const props = defineProps<{ gift: AdminFestivalGift | null, optionKey?: string | null }>()
const emit = defineEmits<{ close: [] }>()
const { getFestivalGiftClaims } = useFestivalGiftAPI()
const claims = ref<AdminFestivalGiftClaim[] | null>(null)
const loadFailed = ref(false)
const filterKey = ref<string | null>(null)
const filterOption = computed(() => props.gift?.options.find(option => option.key === filterKey.value) ?? null)
const shownClaims = computed(() => filterOption.value ? (claims.value ?? []).filter(claim => claim.optionKeys.includes(filterOption.value!.key)) : claims.value ?? [])
watch(() => props.gift?.id, async (id) => {
    claims.value = null
    loadFailed.value = false
    filterKey.value = props.optionKey ?? null
    if (!id) return
    const result = await getFestivalGiftClaims(id)
    if (props.gift?.id !== id) return
    claims.value = result
    loadFailed.value = !result
})
</script>
