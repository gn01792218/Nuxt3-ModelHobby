<template>
    <FormModal
        v-model="isOpen"
        :title="title"
        :description="`請填寫${amountLabel} NT$ ${amount.toLocaleString('en-US')} 的匯款資料，賣家對帳確認入帳後會通知您。`"
        icon="i-heroicons-banknotes"
        submit-label="送出回報"
        size="sm"
        :error="formError"
        :busy="submitting"
        :dirty="isDirty"
        @submit="submit"
    >
        <FormSection :columns="1">
            <MyFormGroup label="匯款帳號末五碼">
                <MyInput v-model="form.transferLast5" inputmode="numeric" maxlength="5" placeholder="例如 12345" />
            </MyFormGroup>
            <MyFormGroup label="匯款時間">
                <MyInput v-model="form.transferAt" type="datetime-local" />
            </MyFormGroup>
        </FormSection>
    </FormModal>
</template>

<script setup lang="ts">
// 回報匯款／補匯運費：填帳號末五碼與匯款時間，檢查規則與 server 共用 parseTransferReport
defineProps<{
    title: string
    amountLabel: string //「應付總額」或「追加運費」
    amount: number
}>()
const emit = defineEmits<{ submit: [payload: { transferLast5: string, transferAt: string }, done: (ok: boolean) => void] }>()
const isOpen = defineModel<boolean>({ default: false })

const form = ref({ transferLast5: '', transferAt: '' })
const formError = ref('')
const { isDirty, markClean } = useFormDirty(() => form.value)

watch(isOpen, (open) => {
    if (!open) return
    form.value = { transferLast5: '', transferAt: toDateTimeLocalValue(new Date()) }
    formError.value = ''
    markClean()
}, { immediate: true })

//送出由父層呼叫 API，完成時呼叫 done 回報結果；送出中不能關閉或重複送出
const { submitting, submit } = useSubmitting(() => {
    //datetime-local 是瀏覽器本地時間，轉成 ISO 字串送出
    const transferAt = form.value.transferAt ? new Date(form.value.transferAt).toISOString() : ''
    const payload = { transferLast5: String(form.value.transferLast5 ?? '').trim(), transferAt }
    const parsed = parseTransferReport(payload)
    formError.value = parsed.error ?? ''
    if (parsed.error !== undefined) return
    return new Promise<void>((resolve) => {
        emit('submit', payload, (ok) => {
            if (ok) isOpen.value = false
            resolve()
        })
    })
})
</script>
