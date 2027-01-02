<template>
    <FormModal
        v-model="isOpen"
        title="購買數位套件"
        :subtitle="kit.title"
        icon="i-heroicons-shopping-bag"
        size="sm"
        submit-label="確認下單"
        :submit-disabled="!canSubmit"
        :error="formError || blockReason"
        :dirty="isDirty"
        :busy="submitting"
        @submit="submit"
    >
        <FormSection title="數量與金額" :columns="1">
            <div class="flex items-center gap-3">
                <UButton color="gray" icon="i-heroicons-minus" :disabled="form.quantity <= 1" aria-label="減少一份" @click="form.quantity--" />
                <span class="w-10 text-center text-lg font-bold tabular-nums text-steel-900 dark:text-steel-50" aria-live="polite">{{ form.quantity }}</span>
                <UButton color="gray" icon="i-heroicons-plus" :disabled="form.quantity >= KIT_ORDER_MAX_QUANTITY" aria-label="增加一份" @click="form.quantity++" />
                <span class="text-xs text-steel-600 dark:text-steel-300">每份都是獨立的一盒，可以各自組裝、塗裝（最多 {{ KIT_ORDER_MAX_QUANTITY }} 份）</span>
            </div>
            <p class="text-sm text-steel-700 dark:text-steel-200">
                NT$ {{ unitPrice.toLocaleString('en-US') }} × {{ form.quantity }} ＝ <strong class="text-base text-acent-600 dark:text-acent-300">NT$ {{ total.toLocaleString('en-US') }}</strong>
                <span class="text-xs">（免運費，不適用優惠券與加購）</span>
            </p>
        </FormSection>
        <FormSection title="付款與派發" :columns="1">
            <ul class="list-disc space-y-1 pl-5 text-sm text-steel-700 dark:text-steel-200">
                <li>只接受銀行轉帳：下單後 {{ SHOP_RULES.paymentDeadlineHours }} 小時內匯款並回報，逾期訂單會自動取消。</li>
                <li>賣家確認入帳後，套件直接派發到你的帳號並寄信通知，到「我的禮物」就能拆開組裝。</li>
            </ul>
            <UTextarea v-model="form.note" :rows="2" :maxlength="ORDER_NOTE_MAX_LENGTH" placeholder="備註（選填）" aria-label="備註" />
        </FormSection>
        <FormSection title="確認事項" :columns="1">
            <UCheckbox v-model="form.agreeTerms">
                <template #label>
                    <span class="text-sm text-steel-700 dark:text-steel-200">我已閱讀並同意 <NuxtLink to="/terms" target="_blank" class="underline">服務條款與下單須知</NuxtLink></span>
                </template>
            </UCheckbox>
            <UCheckbox v-model="form.agreeNoRefund">
                <template #label>
                    <span class="text-sm font-bold text-acent-700 dark:text-acent-300">{{ KIT_NO_REFUND_CONSENT }}</span>
                </template>
            </UCheckbox>
        </FormSection>
    </FormModal>
</template>

<script setup lang="ts">
import useOrderAPI from "~/composables/api/useOrderAPI"
import useKitShopAPI from "~/composables/api/useKitShopAPI"
import type { ShopKit } from "~/types/digitalKit"
import { SHOP_RULES } from "~/data/shop"
import { ORDER_NOTE_MAX_LENGTH, getHeldQuantityLimitMessage, getPendingLimitMessage } from "~/utils/order"
import { KIT_NO_REFUND_CONSENT, KIT_ORDER_MAX_QUANTITY, parseKitCheckoutInput } from "~/utils/kitShop"

// 數位套件結帳（獨立結帳，不經購物車）：數量、備註、同意服務條款與不可退款；收款帳號、待付款上限在開啟時先檢查，能擋的錯誤在送出前就說明
const props = defineProps<{ kit: ShopKit }>()
const isOpen = defineModel<boolean>({ default: false })

const { getCheckoutStatus } = useOrderAPI()
const { createKitOrder } = useKitShopAPI()
const createForm = () => ({ quantity: 1, note: '', agreeTerms: false, agreeNoRefund: false })
const form = ref(createForm())
const formError = ref('')
const { isDirty, markClean } = useFormDirty(() => form.value)
const status = ref<Awaited<ReturnType<typeof getCheckoutStatus>>>(null)

watch(isOpen, async (open) => {
    if (!open) return
    form.value = createForm()
    formError.value = ''
    markClean()
    status.value = await getCheckoutStatus()
})

//呼叫端只在有現金售價時開啟
const unitPrice = computed(() => props.kit.price ?? 0)
const total = computed(() => unitPrice.value * form.value.quantity)
// 送出前就能判斷的原因：收款帳號未設定、待付款筆數或件數到上限
const blockReason = computed(() => {
    if (!status.value) return ''
    if (!status.value.paymentReady) return '賣家尚未設定收款帳號，暫時無法購買，請稍後再試或聯絡賣家'
    if (status.value.pendingOrders >= status.value.maxPendingOrders) return getPendingLimitMessage()
    return getHeldQuantityLimitMessage(status.value.heldQuantity, form.value.quantity) ?? ''
})
const canSubmit = computed(() => !!status.value && !blockReason.value && form.value.agreeTerms && form.value.agreeNoRefund)

const { submitting, submit } = useSubmitting(async () => {
    const payload = { kitSlug: props.kit.slug, ...form.value, expectedTotal: total.value }
    const parsed = parseKitCheckoutInput(payload)
    if (parsed.error !== undefined) {
        formError.value = parsed.error
        return
    }
    formError.value = ''
    const result = await createKitOrder(payload)
    if (!result) return
    markClean()
    isOpen.value = false
    await navigateTo(`/shop/order/${result.orderNo}`)
})
</script>
