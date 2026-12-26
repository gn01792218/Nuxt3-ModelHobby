<template>
    <UModal v-model="isOpen" :prevent-close="loading">
        <UCard :ui="{ divide: '' }">
            <div class="flex gap-3">
                <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full" :class="iconWrapperClass">
                    <UIcon :name="icon" class="h-5 w-5" />
                </div>
                <div class="min-w-0">
                    <h3 class="text-base font-bold">{{ title }}</h3>
                    <p v-if="description" class="mt-1 text-sm text-steel-500">{{ description }}</p>
                </div>
            </div>
            <!-- 需要附上預覽或補充說明時放在 default slot（例如切換收款帳號時預覽買家看到的匯款資訊） -->
            <div v-if="$slots.default" class="mt-4 space-y-2">
                <slot />
            </div>
            <div class="mt-5 flex justify-end gap-3">
                <UButton label="取消" color="gray" variant="outline" :disabled="loading" @click="isOpen = false" />
                <UButton :label="confirmLabel" :color="danger ? 'red' : 'primary'" :loading="loading" @click="emit('confirm')" />
            </div>
        </UCard>
    </UModal>
</template>

<script setup lang="ts">
// 共用確認彈窗，取代瀏覽器原生 confirm()；按確認只 emit confirm，關閉時機由呼叫端決定（可搭配 loading）
const props = withDefaults(defineProps<{
    title: string
    description?: string
    confirmLabel?: string
    danger?: boolean
    loading?: boolean
}>(), {
    confirmLabel: '確定',
    danger: false,
    loading: false,
})
const emit = defineEmits<{ confirm: [] }>()
const isOpen = defineModel<boolean>({ default: false })

const icon = computed(() => props.danger ? 'i-heroicons-exclamation-triangle' : 'i-heroicons-question-mark-circle')
const iconWrapperClass = computed(() => props.danger ? 'bg-acent-100 text-acent-600' : 'bg-main-100 text-main-600')
</script>
