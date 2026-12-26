<template>
    <FormModal
        v-model="isOpen"
        :title="account ? '編輯收款帳號' : '新增收款帳號'"
        :subtitle="step === 'preview' ? '確認買家會看到的匯款資訊' : undefined"
        :description="description"
        icon="i-heroicons-building-library"
        :error="errorMessage"
        :busy="submitting"
        :submit-label="step === 'edit' ? '下一步：預覽' : '確認儲存'"
        :dirty="isDirty"
        @submit="onSubmit"
    >
        <FormSection v-if="step === 'edit'">
            <MyFormGroup :label="`名稱（選填，只有你看得到，最多 ${PAYMENT_ACCOUNT_LABEL_MAX_LENGTH} 字）`" class="sm:col-span-full">
                <MyInput v-model="form.label" :maxlength="PAYMENT_ACCOUNT_LABEL_MAX_LENGTH" placeholder="例如：玉山主帳戶" />
            </MyFormGroup>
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
            <p class="text-sm font-bold">{{ previewTitle }}</p>
            <!-- 買家訂單頁是固定深色底，預覽也放在深色底上，跟買家看到的一樣 -->
            <div class="rounded-xl bg-steel-950 p-1">
                <ShopOrderPaymentInfoCard :info="previewInfo" />
            </div>
            <p v-if="lengthHint" class="text-sm text-earth-700 dark:text-earth-300">{{ lengthHint }}</p>
            <template v-if="affectsBuyers">
                <p v-if="!account" class="text-sm font-bold text-main-700 dark:text-main-300">目前沒有使用中的收款帳號，這組儲存後會直接設為使用中並開放結帳。</p>
                <p v-if="pendingTransferOrders" class="text-sm text-steel-700 dark:text-steel-200">
                    目前有 {{ pendingTransferOrders }} 筆待匯款訂單，儲存後會寄信通知這些買家改匯到這組帳號。
                </p>
                <p class="text-sm text-steel-600 dark:text-steel-300">儲存後會寄通知信到站長信箱。</p>
            </template>
            <p v-else-if="!activeAfterSave" class="text-sm text-steel-600 dark:text-steel-300">這組帳號儲存後先備用，買家看不到；要使用時在清單按「設為使用中」。</p>
        </div>

        <template #footer-start>
            <UButton v-if="step === 'preview'" label="返回修改" color="gray" variant="ghost" icon="i-heroicons-arrow-left" :disabled="submitting" @click="backToEdit" />
        </template>
    </FormModal>
</template>

<script setup lang="ts">
import useOrderAPI from "~/composables/api/useOrderAPI"
import { TW_BANKS } from "~/data/banks"
import type { PaymentAccountInput, PaymentAccountSetting, ShopPaymentAccount } from "~/types/order"
import {
    EMPTY_PAYMENT_INFO, PAYMENT_ACCOUNT_LABEL_MAX_LENGTH, PAYMENT_ACCOUNT_TEST_TRANSFER_TOAST, findBank, getAccountLengthHint, getPaymentAccountTitle, isSamePaymentInfo, resolvePaymentAccountInput, validatePaymentAccount,
} from "~/utils/shopPaymentInfo"

// 新增/編輯一組收款帳號：銀行從財金公司清單選（名稱依代碼帶入，不能自己改）；先預覽買家看到的樣子，確認後才儲存
// 會影響買家的情況（改到使用中那組、或新增時目前沒有使用中帳號而直接啟用）才提示通知信與待匯款訂單數；儲存後的提示依 server 回傳的 activeInfoChanged
const isOpen = defineModel<boolean>({ default: false })
const props = defineProps<{
    account: ShopPaymentAccount | null //null 代表新增
    hasActive: boolean //目前是否有使用中的帳號
    pendingTransferOrders: number
}>()
const emit = defineEmits<{ saved: [setting: PaymentAccountSetting] }>()

const { createPaymentAccount, updatePaymentAccount } = useOrderAPI()
const { sendToast } = useMyToast()

const bankOptions = TW_BANKS.map(bank => ({ code: bank.code, label: `${bank.code} ${bank.name}` }))
const emptyForm = (): PaymentAccountInput => ({ ...EMPTY_PAYMENT_INFO, label: '' })

const form = ref<PaymentAccountInput>(emptyForm())
const step = ref<'edit' | 'preview'>('edit')
const errorMessage = ref('')
const { isDirty, markClean } = useFormDirty(() => form.value)

const previewInfo = computed(() => resolvePaymentAccountInput(form.value))
const previewTitle = computed(() => getPaymentAccountTitle(previewInfo.value))
const lengthHint = computed(() => getAccountLengthHint(form.value.bankCode, form.value.accountNo))
//儲存後這組是不是使用中：編輯使用中那組，或新增時目前沒有使用中的帳號
const activeAfterSave = computed(() => props.account ? props.account.isActive : !props.hasActive)
//買家看到的帳號會不會因此改變（只改名稱不算）
const affectsBuyers = computed(() => activeAfterSave.value && (!props.account || !isSamePaymentInfo(props.account, previewInfo.value)))
const description = computed(() => step.value === 'edit'
    ? '買家只看得到「使用中」那組的銀行、帳號與戶名，名稱只有你看得到。'
    : undefined)

watch(isOpen, (open) => {
    if (!open) return
    errorMessage.value = ''
    step.value = 'edit'
    const account = props.account
    //編輯的是複本；先前存的代碼不在清單裡（例如銀行合併）時清空銀行，要求重新選
    form.value = account
        ? { label: account.label, bankCode: findBank(account.bankCode) ? account.bankCode : '', bankName: account.bankName, accountNo: account.accountNo, accountName: account.accountName }
        : emptyForm()
    markClean()
}, { immediate: true })

function backToEdit() {
    errorMessage.value = ''
    step.value = 'edit'
}

function onSubmit() {
    if (step.value === 'edit') {
        errorMessage.value = validatePaymentAccount(previewInfo.value) ?? ''
        if (!errorMessage.value) step.value = 'preview'
        return
    }
    save()
}

const { submitting, submit: save } = useSubmitting(async () => {
    errorMessage.value = validatePaymentAccount(previewInfo.value) ?? ''
    if (errorMessage.value) return
    const setting = props.account
        ? await updatePaymentAccount(props.account.id, previewInfo.value)
        : await createPaymentAccount(previewInfo.value)
    if (!setting) return
    emit('saved', setting)
    //依 server 實際結果決定提示（另一個分頁可能已改過使用中帳號，畫面上的預覽說明不一定準）
    sendToast(setting.activeInfoChanged ? PAYMENT_ACCOUNT_TEST_TRANSFER_TOAST : { title: '已儲存收款帳號', color: 'green', icon: 'i-heroicons-information-circle' })
    isOpen.value = false
})
</script>
