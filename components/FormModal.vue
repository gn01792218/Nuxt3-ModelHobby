<template>
    <UModal v-model="isOpen" :prevent-close="busy || dirty" :ui="{ width: SIZE_CLASSES[size] }" :aria-label="title" v-bind="$attrs" @close="emit('cancel')" @close-prevented="onClosePrevented">
        <ModalLayout :title="title" :subtitle="subtitle" :description="description" :icon="icon" :error="error" :busy="busy" @close="requestClose">
            <slot />
            <template v-if="$slots['footer-start']" #footer-start>
                <slot name="footer-start" />
            </template>
            <template #footer>
                <UButton label="取消" color="gray" variant="outline" :disabled="busy" @click="requestClose" />
                <UButton :label="submitLabel" color="primary" :loading="busy" :disabled="submitDisabled" @click="emit('submit')" />
            </template>
        </ModalLayout>
        <ConfirmModal
            :model-value="!!confirmReason"
            :title="confirmReason === 'leave' ? '離開這一頁？' : '放棄編輯的內容？'"
            description="剛才修改的資料還沒儲存，離開後會遺失。"
            confirm-label="放棄修改"
            danger
            @update:model-value="(open) => { if (!open) dismissConfirm() }"
            @confirm="confirmDiscard"
        />
    </UModal>
</template>

<script setup lang="ts">
// 表單彈窗：沒修改時點外面/Esc 照常關閉；有修改（dirty）時改為先確認放棄，換頁也會先確認（useUnsavedChanges）
// 標題列、取消／送出按鈕與版面都由這裡提供（ModalLayout），呼叫端只放欄位（用 FormSection 分組）；儲存成功由呼叫端直接把 v-model 設為 false（不經確認、不觸發 cancel）
// cancel：使用者放棄編輯而關閉（點外面、Esc、取消、確認放棄），需要還原資料或清孤兒圖時接這個事件
defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
    title: string
    subtitle?: string //標題下方的一行補充，例如正在編輯哪一筆
    description?: string //內容最上方的說明
    icon?: string
    size?: 'sm' | 'md' | 'lg' | 'xl' //彈窗寬度
    submitLabel?: string
    submitDisabled?: boolean
    error?: string //表單檢查的錯誤訊息，顯示在按鈕列上方
    dirty?: boolean
    busy?: boolean //送出中：一律不能關閉，有修改時也不能換頁
}>(), {
    icon: 'i-heroicons-pencil-square',
    size: 'md',
    submitLabel: '儲存',
    dirty: false,
    busy: false,
})
const emit = defineEmits<{ cancel: [], submit: [] }>()
const isOpen = defineModel<boolean>({ default: false })

const SIZE_CLASSES = {
    sm: 'w-full sm:max-w-lg',
    md: 'w-full sm:max-w-2xl',
    lg: 'w-full sm:max-w-3xl',
    xl: 'w-full sm:max-w-5xl',
} as const

const { setDirty, pendingLeave, answerLeave } = useUnsavedChanges()
const owner = Symbol('form-modal')
const confirmReason = ref<'close' | 'leave' | null>(null)

watch(() => isOpen.value && props.dirty, (dirty) => setDirty(owner, dirty), { immediate: true })
onBeforeUnmount(() => {
    setDirty(owner, false)
    if (pendingLeave.value?.owner === owner) answerLeave(false)
})

//換頁詢問輪到這個彈窗時顯示確認；送出中直接留在原頁，避免放棄時清掉正要存進資料庫的圖片
watch(() => pendingLeave.value?.owner === owner, (mine) => {
    if (!mine) return
    if (props.busy) answerLeave(false)
    else confirmReason.value = 'leave'
})

function close() {
    isOpen.value = false
    emit('cancel')
}

function requestClose() {
    if (props.busy) return
    if (props.dirty) confirmReason.value = 'close'
    else close()
}

function onClosePrevented() {
    if (!props.busy && props.dirty) confirmReason.value = 'close'
}

function confirmDiscard() {
    const reason = confirmReason.value
    confirmReason.value = null
    setDirty(owner, false)
    close()
    if (reason === 'leave') answerLeave(true)
}

function dismissConfirm() {
    if (confirmReason.value === 'leave') answerLeave(false)
    confirmReason.value = null
}
</script>
