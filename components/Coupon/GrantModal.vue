<template>
    <FormModal
        v-model="isOpen"
        title="發放會員專屬券"
        :subtitle="coupon.name"
        icon="i-heroicons-gift"
        submit-label="發放並寄信通知"
        :description="`勾選下過單的會員或輸入 Email（一次最多 ${COUPON_GRANT_EMAILS_MAX} 位），新發放的會員會收到通知信，可在「優惠券與購物金」查看。`"
        :error="formError"
        :dirty="isDirty"
        :busy="submitting"
        @submit="submit"
    >
        <div class="space-y-4">
            <FormSection title="下過單的會員" :columns="1">
                <MyInput v-model="keyword" icon="i-heroicons-magnifying-glass" placeholder="搜尋姓名或 Email" :maxlength="QUERY_TEXT_MAX_LENGTH" aria-label="搜尋會員" />
                <p v-if="buyers === null" class="text-sm text-steel-600 dark:text-steel-300">載入中…</p>
                <p v-else-if="!filteredBuyers.length" class="text-sm text-steel-600 dark:text-steel-300">{{ buyers.length ? '找不到符合的會員' : '還沒有會員下過單' }}</p>
                <ul v-else class="max-h-64 space-y-1 overflow-y-auto">
                    <li v-for="buyer in filteredBuyers" :key="buyer.userId">
                        <UCheckbox v-model="form.userIds" :value="buyer.userId" :disabled="grantedIds.has(buyer.userId)">
                            <template #label>
                                <span class="text-sm text-steel-700 dark:text-steel-200">{{ buyer.name }}・{{ buyer.email }}</span>
                                <span v-if="grantedIds.has(buyer.userId)" class="ml-1 text-xs text-steel-600 dark:text-steel-300">（已發放）</span>
                            </template>
                        </UCheckbox>
                    </li>
                </ul>
                <p class="text-xs text-steel-600 dark:text-steel-300">已勾選 {{ form.userIds.length }} 位</p>
            </FormSection>
            <FormSection title="輸入 Email" :columns="1">
                <UTextarea v-model="form.emails" :rows="3" autoresize placeholder="多個 Email 用逗號、空白或換行分隔" aria-label="會員 Email" />
                <p class="text-xs text-steel-600 dark:text-steel-300">Email 要是本站已註冊、已驗證 Email 的帳號，找不到或未驗證的會列出來，不會發放。</p>
            </FormSection>
        </div>
    </FormModal>
</template>

<script setup lang="ts">
import useCouponAPI from '~/composables/api/useCouponAPI'
import type { AdminCoupon, AdminCouponDetail, CouponBuyer, CouponGrantResult } from '~/types/coupon'
import { COUPON_GRANT_EMAILS_MAX, formatGrantResultMessage, parseGrantEmails } from '~/utils/coupon'
import { QUERY_TEXT_MAX_LENGTH } from '~/utils/queryState'

// 發會員專屬券：買家清單與 Email 都只給站長看
const props = defineProps<{ coupon: AdminCoupon, detail: AdminCouponDetail | null }>()
const emit = defineEmits<{ granted: [result: CouponGrantResult] }>()
const isOpen = defineModel<boolean>({ default: false })

const { getCouponBuyers, grantCoupon } = useCouponAPI()
const { sendToast } = useMyToast()

const buyers = ref<CouponBuyer[] | null>(null)
const keyword = ref('')
const form = ref({ userIds: [] as string[], emails: '' })
const formError = ref('')
const { isDirty, markClean } = useFormDirty(() => form.value)
const grantedIds = computed(() => new Set(props.detail?.grants.map(grant => grant.userId) ?? []))
const filteredBuyers = computed(() => {
    const text = keyword.value.trim().toLowerCase()
    const list = buyers.value ?? []
    return text ? list.filter(buyer => buyer.name.toLowerCase().includes(text) || buyer.email.toLowerCase().includes(text)) : list
})

watch(isOpen, async (open) => {
    if (!open) return
    form.value = { userIds: [], emails: '' }
    keyword.value = ''
    formError.value = ''
    markClean()
    if (!buyers.value) buyers.value = (await getCouponBuyers()) ?? []
})

const { submitting, submit } = useSubmitting(save)
async function save() {
    const emails = parseGrantEmails(form.value.emails)
    formError.value = emails.error ?? ''
    if (emails.error !== undefined) return
    if (!form.value.userIds.length && !emails.data.length) {
        formError.value = '請勾選會員或輸入 Email'
        return
    }
    if (form.value.userIds.length > COUPON_GRANT_EMAILS_MAX) {
        formError.value = `一次最多勾選 ${COUPON_GRANT_EMAILS_MAX} 位會員`
        return
    }
    const result = await grantCoupon(props.coupon.id, form.value.userIds, form.value.emails)
    if (!result) return
    emit('granted', result)
    sendToast({ title: formatGrantResultMessage(result), color: result.unavailableUsers ? 'ochre' : 'green', icon: 'i-heroicons-information-circle' })
    if (result.notFoundEmails.length) {
        //找不到的 Email 留在欄位裡讓站長修正
        form.value = { userIds: [], emails: result.notFoundEmails.join('\n') }
        markClean()
        formError.value = `找不到這些 Email 的帳號或 Email 尚未驗證，沒有發放：${result.notFoundEmails.join('、')}`
        return
    }
    isOpen.value = false
}
</script>
