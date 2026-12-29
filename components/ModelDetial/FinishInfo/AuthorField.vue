<template>
    <MyFormGroup label="創作者">
        <MySelect v-model="choice" :options="options" aria-label="創作者" />
    </MyFormGroup>
    <MyFormGroup v-if="choice === OTHER" label="創作者名稱" :hint="`${(authorName ?? '').length}/${AUTHOR_NAME_MAX_LENGTH}`">
        <MyInput ref="nameInput" v-model="authorNameText" :maxlength="AUTHOR_NAME_MAX_LENGTH" placeholder="例如委託上色的創作者" />
    </MyFormGroup>
    <p class="text-xs text-steel-600 dark:text-steel-300 sm:col-span-full">
        {{ choice === OTHER ? '沒有頻道的創作者只顯示名稱，不能點；名稱空白時顯示預設頻道。' : '作品卡片與展示頁的創作者會連到這個頻道。' }}
    </p>
</template>

<script setup lang="ts">
import { AUTHOR_NAME_MAX_LENGTH } from '~/utils/creator'

// 完成資訊的作者：選頻道，或選「其他作者」填名稱（沒有頻道的作者，例如委託別人上色）
// 兩個都空時前台顯示預設頻道，所以選單把「沒選」當成預設頻道顯示
const creatorId = defineModel<number | null>('creatorId', { default: null })
const authorName = defineModel<string | null>('authorName', { default: null })

const OTHER = 'other'
const { creators, defaultCreator } = useCreators()
const options = computed(() => [
    ...creators.value.map(creator => ({ value: creator.id, label: creator.id === defaultCreator.value?.id ? `${creator.name}（預設頻道）` : creator.name })),
    { value: OTHER, label: '其他創作者（沒有頻道，填寫名稱）' },
])

const nameInput = ref()
// 剛切到「其他作者」、名稱還沒填時也要維持在「其他作者」
const otherSelected = ref(false)
watch(creatorId, (id) => { if (id) otherSelected.value = false })
const choice = computed<number | typeof OTHER>({
    get() {
        if (creatorId.value && creators.value.some(creator => creator.id === creatorId.value)) return creatorId.value
        if (otherSelected.value || authorName.value || !defaultCreator.value) return OTHER
        return defaultCreator.value.id
    },
    set(value) {
        if (value === OTHER) {
            otherSelected.value = true
            creatorId.value = null
            nextTick(() => nameInput.value?.$el?.querySelector?.('input')?.focus())
            return
        }
        otherSelected.value = false
        creatorId.value = value
        authorName.value = null
    },
})
const authorNameText = computed({
    get: () => authorName.value ?? '',
    set: (value: string) => { authorName.value = value },
})
</script>
