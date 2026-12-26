<template>
    <FormModal
        v-model="isOpen"
        title="收款帳號"
        description="買家下單後，只有在自己待匯款的訂單頁與下單通知信看得到這組帳號。四個欄位都填寫後才開放結帳；全部留空即清除設定，結帳會暫停。"
        icon="i-heroicons-building-library"
        :error="errorMessage"
        :busy="submitting"
        :submit-disabled="loadFailed"
        :dirty="isDirty"
        @submit="submit"
    >
        <FormSection>
            <MyFormGroup label="銀行代碼（3 碼）">
                <MyInput v-model="form.bankCode" inputmode="numeric" maxlength="3" placeholder="例如 822" />
            </MyFormGroup>
            <MyFormGroup label="銀行名稱">
                <MyInput v-model="form.bankName" placeholder="例如 中國信託" />
            </MyFormGroup>
            <MyFormGroup label="帳號">
                <MyInput v-model="form.accountNo" inputmode="numeric" />
            </MyFormGroup>
            <MyFormGroup label="戶名">
                <MyInput v-model="form.accountName" />
            </MyFormGroup>
        </FormSection>
    </FormModal>
</template>

<script setup lang="ts">
import useOrderAPI from "~/composables/api/useOrderAPI"
import type { ShopPaymentInfo } from "~/types/order"
import { EMPTY_PAYMENT_INFO, normalizePaymentInfo, validatePaymentInfo } from "~/utils/shopPaymentInfo"

// 上架基礎設置 →「收款帳號」：站長設定買家匯款用的帳號（全站一組）
const isOpen = defineModel<boolean>({ default: false })

const { getPaymentInfo, updatePaymentInfo } = useOrderAPI()
const { sendToast } = useMyToast()

const form = ref<ShopPaymentInfo>({ ...EMPTY_PAYMENT_INFO })
//載入失敗時不能用空白表單當初始值，否則直接儲存會把原本的設定清掉
const loadFailed = ref(false)
const errorMessage = ref('')
const { isDirty, markClean } = useFormDirty(() => form.value)

watch(isOpen, async (open) => {
    if (!open) return
    errorMessage.value = ''
    loadFailed.value = false
    const current = await getPaymentInfo()
    if (current === null) {
        loadFailed.value = true
        errorMessage.value = '目前的設定載入失敗，請關閉後再試一次'
        return
    }
    form.value = normalizePaymentInfo(current)
    markClean()
}, { immediate: true })

const { submitting, submit } = useSubmitting(async () => {
    if (loadFailed.value) return
    errorMessage.value = validatePaymentInfo(form.value) ?? ''
    if (errorMessage.value) return
    const saved = await updatePaymentInfo(normalizePaymentInfo(form.value))
    if (!saved) return
    sendToast({ title: '已儲存收款帳號', color: 'green', icon: 'i-heroicons-information-circle' })
    isOpen.value = false
})
</script>
