<template>
    <UModal v-model="isOpen" :prevent-close="busy || dirty" v-bind="$attrs" @close="emit('cancel')" @close-prevented="onClosePrevented">
        <slot :request-close="requestClose" />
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
// 取消按鈕用 slot 提供的 requestClose；儲存成功由呼叫端直接把 v-model 設為 false（不經確認、不觸發 cancel）
// cancel：使用者放棄編輯而關閉（點外面、Esc、取消、確認放棄），需要還原資料或清孤兒圖時接這個事件
defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
    dirty?: boolean
    busy?: boolean //送出中：一律不能關閉
}>(), {
    dirty: false,
    busy: false,
})
const emit = defineEmits<{ cancel: [] }>()
const isOpen = defineModel<boolean>({ default: false })

const { setDirty, pendingLeave, answerLeave } = useUnsavedChanges()
const owner = Symbol('form-modal')
const confirmReason = ref<'close' | 'leave' | null>(null)

watch(() => isOpen.value && props.dirty, (dirty) => setDirty(owner, dirty), { immediate: true })
onBeforeUnmount(() => {
    setDirty(owner, false)
    if (pendingLeave.value?.owner === owner) answerLeave(false)
})

//換頁詢問輪到這個彈窗時顯示確認
watch(() => pendingLeave.value?.owner === owner, (mine) => {
    if (mine) confirmReason.value = 'leave'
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
