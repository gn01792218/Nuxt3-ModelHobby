<template>
    <FormModal
        v-model="isOpen"
        title="收款帳號"
        :subtitle="step === 'preview' ? '確認買家會看到的匯款資訊' : undefined"
        description="買家下單後，只有在自己待匯款的訂單頁與通知信看得到這組帳號。三個欄位都填寫後才開放結帳；清除設定後結帳會暫停。"
        icon="i-heroicons-building-library"
        :error="errorMessage"
        :busy="submitting"
        :submit-disabled="loadFailed"
        :submit-label="step === 'edit' ? '下一步：預覽' : '確認儲存'"
        :dirty="isDirty"
        @submit="onSubmit"
    >
        <FormSection v-if="step === 'edit'">
            <MyFormGroup label="銀行（可輸入代碼或名稱搜尋）" class="sm:col-span-full">
                <USelectMenu
                    v-model="form.bankCode"
                    :options="bankOptions"
                    value-attribute="code"
                    option-attribute="label"
                    searchable
                    searchable-placeholder="輸入代碼或名稱，例如 822、中信"
                    placeholder="請選擇銀行"
                    aria-label="銀行"
                >
                    <template #empty>沒有銀行可選</template>
                    <template #option-empty="{ query }">找不到「{{ query }}」</template>
                </USelectMenu>
            </MyFormGroup>
            <MyFormGroup label="帳號">
                <MyInput v-model="form.accountNo" inputmode="numeric" autocomplete="off" />
                <p v-if="lengthHint" class="mt-1 text-sm text-earth-700 dark:text-earth-300" role="status">{{ lengthHint }}</p>
            </MyFormGroup>
            <MyFormGroup label="戶名">
                <MyInput v-model="form.accountName" />
            </MyFormGroup>
        </FormSection>

        <div v-else class="space-y-3">
            <template v-if="isClearing">
                <p class="text-sm font-bold text-acent-600 dark:text-acent-300">將清除收款帳號，結帳會暫停到重新設定為止。</p>
            </template>
            <template v-else>
                <!-- 買家訂單頁是固定深色底，預覽也放在深色底上，跟買家看到的一樣 -->
                <div class="rounded-xl bg-steel-950 p-1">
                    <ShopOrderPaymentInfoCard :info="previewInfo" />
                </div>
                <p v-if="lengthHint" class="text-sm text-earth-700 dark:text-earth-300">{{ lengthHint }}</p>
            </template>
            <p v-if="pendingTransferOrders && changed" class="text-sm text-steel-700 dark:text-steel-200">
                目前有 {{ pendingTransferOrders }} 筆待匯款訂單，
                {{ isClearing ? '清除後這些買家在訂單頁會看不到收款帳號，請自行聯絡買家。' : '儲存後會寄信通知這些買家改匯到新帳號。' }}
            </p>
            <p v-if="changed" class="text-sm text-steel-600 dark:text-steel-300">儲存後會寄通知信到站長信箱。</p>
        </div>

        <template #footer-start>
            <UButton v-if="step === 'preview'" label="返回修改" color="gray" variant="ghost" icon="i-heroicons-arrow-left" :disabled="submitting" @click="backToEdit" />
            <UButton v-else-if="!isPaymentInfoEmpty(original)" label="清除設定" color="red" variant="ghost" icon="i-heroicons-trash" :disabled="loadFailed" @click="clearForm" />
        </template>
    </FormModal>
</template>

<script setup lang="ts">
import useOrderAPI from "~/composables/api/useOrderAPI"
import { TW_BANKS } from "~/data/banks"
import type { ShopPaymentInfo } from "~/types/order"
import { EMPTY_PAYMENT_INFO, findBank, getAccountLengthHint, isPaymentInfoConfigured, isPaymentInfoEmpty, isSamePaymentInfo, normalizePaymentInfo, resolvePaymentInfo, validatePaymentInfo } from "~/utils/shopPaymentInfo"

// 上架基礎設置 →「收款帳號」：站長設定買家匯款用的帳號（全站一組）
// 銀行從財金公司清單選（名稱依代碼帶入，不能自己改）；先預覽買家看到的樣子，確認後才儲存
const isOpen = defineModel<boolean>({ default: false })

const { getPaymentInfo, updatePaymentInfo } = useOrderAPI()
const { sendToast } = useMyToast()

const bankOptions = TW_BANKS.map(bank => ({ code: bank.code, label: `${bank.code} ${bank.name}` }))

const form = ref<ShopPaymentInfo>({ ...EMPTY_PAYMENT_INFO })
const original = ref<ShopPaymentInfo>({ ...EMPTY_PAYMENT_INFO })
const pendingTransferOrders = ref(0)
const step = ref<'edit' | 'preview'>('edit')
//載入失敗時不能用空白表單當初始值，否則直接儲存會把原本的設定清掉
const loadFailed = ref(false)
const errorMessage = ref('')
const { isDirty, markClean } = useFormDirty(() => form.value)

const previewInfo = computed(() => resolvePaymentInfo(form.value))
const isClearing = computed(() => isPaymentInfoEmpty(form.value))
const changed = computed(() => !isSamePaymentInfo(original.value, previewInfo.value))
const lengthHint = computed(() => getAccountLengthHint(form.value.bankCode, form.value.accountNo))

watch(isOpen, async (open) => {
    if (!open) return
    errorMessage.value = ''
    loadFailed.value = false
    step.value = 'edit'
    const current = await getPaymentInfo()
    if (current === null) {
        loadFailed.value = true
        errorMessage.value = '目前的設定載入失敗，請關閉後再試一次'
        return
    }
    original.value = normalizePaymentInfo(current.info)
    pendingTransferOrders.value = current.pendingTransferOrders
    //先前存的代碼不在清單裡（例如銀行合併）時清空銀行，要求重新選
    form.value = { ...original.value, bankCode: findBank(original.value.bankCode) ? original.value.bankCode : '' }
    markClean()
}, { immediate: true })

//銀行下拉選單不能清空，清除設定改用按鈕：清空後直接進預覽確認
function clearForm() {
    form.value = { ...EMPTY_PAYMENT_INFO }
    errorMessage.value = ''
    step.value = 'preview'
}

function backToEdit() {
    errorMessage.value = ''
    step.value = 'edit'
}

function onSubmit() {
    if (loadFailed.value) return
    if (step.value === 'edit') {
        errorMessage.value = validatePaymentInfo(form.value) ?? ''
        if (!errorMessage.value) step.value = 'preview'
        return
    }
    save()
}

const { submitting, submit: save } = useSubmitting(async () => {
    errorMessage.value = validatePaymentInfo(form.value) ?? ''
    if (errorMessage.value) return
    const saved = await updatePaymentInfo(previewInfo.value)
    if (!saved) return
    if (changed.value && isPaymentInfoConfigured(saved)) {
        sendToast({
            title: '已儲存收款帳號',
            description: '建議用另一個帳戶轉 1 元到這個帳號，確認帳號、戶名都正確再開始收單。',
            color: 'green',
            icon: 'i-heroicons-information-circle',
            timeout: 15000,
        })
    }
    else {
        sendToast({ title: '已儲存收款帳號', color: 'green', icon: 'i-heroicons-information-circle' })
    }
    isOpen.value = false
})
</script>
