<template>
    <FormModal
        v-model="isOpen"
        title="發會員專屬券"
        :subtitle="subtitle"
        icon="i-heroicons-gift"
        submit-label="發放並寄信通知"
        :description="`選一張「指定會員專屬」的優惠券發給勾選的會員（一次最多 ${COUPON_GRANT_EMAILS_MAX} 位），先前已拿到的會略過，新拿到的會收到通知信。`"
        :error="formError"
        :dirty="isDirty"
        :busy="submitting"
        :submit-disabled="!coupons?.length"
        @submit="submit"
    >
        <FormSection title="優惠券" :columns="1">
            <p v-if="coupons === null" class="text-sm text-steel-600 dark:text-steel-300" role="status">
                <template v-if="loadFailed">讀取優惠券失敗，<button type="button" class="text-main-700 underline dark:text-main-300" @click="loadCoupons">重試</button></template>
                <template v-else>載入中…</template>
            </p>
            <p v-else-if="!coupons.length" class="text-sm text-steel-600 dark:text-steel-300">
                沒有可以發放的會員專屬券（要是啟用中、未過期、還沒發完的「指定會員專屬」券），請先到
                <NuxtLink to="/User/MyModel/Coupons" class="text-main-700 underline dark:text-main-300">優惠券管理</NuxtLink>
                新增。
            </p>
            <URadioGroup v-else v-model="form.couponId" :options="couponOptions" legend="要發的優惠券" :ui="{ legend: 'sr-only' }" />
        </FormSection>
    </FormModal>
</template>

<script setup lang="ts">
import useCouponAPI from '~/composables/api/useCouponAPI'
import { CouponDistribution, type AdminCoupon, type CouponGrantResult } from '~/types/coupon'
import type { AdminMember } from '~/types/member'
import { COUPON_GRANT_EMAILS_MAX, describeCouponRule, formatGrantResultMessage, getCouponLimitError } from '~/utils/coupon'
import { getMemberDisplayName } from '~/utils/member'

// 從會員管理發會員專屬券：沿用優惠券管理的發券 API（server 會再檢查券的狀態、略過已發過的會員並寄通知信）
const props = defineProps<{ members: AdminMember[] }>()
const emit = defineEmits<{ granted: [result: CouponGrantResult] }>()
const isOpen = defineModel<boolean>({ default: false })

const { getAdminCoupons, grantCoupon } = useCouponAPI()
const { sendToast } = useMyToast()

const coupons = ref<AdminCoupon[] | null>(null)
const loadFailed = ref(false)
const form = ref({ couponId: null as number | null })
const formError = ref('')
const { isDirty, markClean } = useFormDirty(() => form.value)

const subtitle = computed(() => {
    const [first] = props.members
    if (!first) return ''
    const name = getMemberDisplayName(first.nickname, first.accountName, first.email)
    return props.members.length > 1 ? `${name} 等 ${props.members.length} 位會員` : name
})
const couponOptions = computed(() => (coupons.value ?? []).map(coupon => ({
    value: coupon.id,
    label: `${coupon.title}（${coupon.name}）・${describeCouponRule(coupon)}`,
})))

//跟 server 一樣：停用、過期、用完的券不能發；還沒開始的可以先發
const isGrantable = (coupon: AdminCoupon) =>
    coupon.distribution === CouponDistribution.會員專屬 && !getCouponLimitError({ ...coupon, startsAt: null, perUserLimit: null }, 0)

//讀取可發的券：失敗時顯示重試，不要誤當成「沒有券」；快速關掉再打開時只採用最後一次請求的結果
let requestId = 0
async function loadCoupons() {
    const current = ++requestId
    coupons.value = null
    loadFailed.value = false
    const result = await getAdminCoupons()
    if (current !== requestId || !isOpen.value) return
    if (!result) {
        loadFailed.value = true
        return
    }
    coupons.value = result.filter(isGrantable)
    if (coupons.value.length === 1) form.value.couponId = coupons.value[0]!.id
    markClean()
}

watch(isOpen, (open) => {
    if (!open) return
    form.value = { couponId: null }
    formError.value = ''
    markClean()
    loadCoupons()
})

const { submitting, submit } = useSubmitting(save)
async function save() {
    if (!form.value.couponId) {
        formError.value = '請選擇要發的優惠券'
        return
    }
    if (props.members.length > COUPON_GRANT_EMAILS_MAX) {
        formError.value = `一次最多發給 ${COUPON_GRANT_EMAILS_MAX} 位會員，請減少勾選`
        return
    }
    if (props.members.some(member => !member.emailVerified)) {
        formError.value = 'Email 未驗證的會員不能發券，請取消勾選'
        return
    }
    formError.value = ''
    const result = await grantCoupon(form.value.couponId, props.members.map(member => member.userId), '')
    if (!result) return
    emit('granted', result)
    sendToast({ title: formatGrantResultMessage(result), color: result.unavailableUsers ? 'ochre' : 'green', icon: 'i-heroicons-information-circle' })
    markClean()
    isOpen.value = false
}
</script>
