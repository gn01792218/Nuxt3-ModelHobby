<template>
    <UModal v-model="isOpen" :prevent-close="busy" :ui="{ width: 'w-full sm:max-w-2xl' }" aria-label="優惠券使用紀錄">
        <ModalLayout :title="coupon.name" :subtitle="`買家看到：${coupon.title}`" icon="i-heroicons-ticket" :busy="busy" @close="isOpen = false">
            <template v-if="isMember" #actions>
                <UButton icon="i-heroicons-gift" label="發放" color="primary" :disabled="!detail || busy || !!grantError" :title="grantError ?? undefined" @click="showGrant = true" />
            </template>

            <p v-if="!detail" class="py-6 text-center text-sm text-steel-600 dark:text-steel-300">{{ loadFailed ? '載入失敗，請關閉後再試一次' : '載入中…' }}</p>
            <div v-else class="space-y-5">
                <section v-if="isMember">
                    <h3 class="mb-2 font-bold text-steel-800 dark:text-steel-100">已發放（{{ detail.grants.length }} 位）</h3>
                    <p v-if="!detail.grants.length" class="text-sm text-steel-600 dark:text-steel-300">還沒有發給任何會員。</p>
                    <ul v-else class="divide-y divide-steel-200 text-sm dark:divide-steel-700">
                        <li v-for="grant in detail.grants" :key="grant.id" class="flex items-center justify-between gap-3 py-2">
                            <span class="min-w-0">
                                <TruncateText :text="grant.email" class="text-steel-800 dark:text-steel-100" />
                                <span class="block text-xs text-steel-600 dark:text-steel-300">{{ formatDateYYYYMMDD(grant.createdAt) }} 發放・{{ isCoinOnly ? '模幣已入帳' : `已使用 ${grant.usedCount} 次` }}</span>
                            </span>
                            <UButton v-if="!isCoinOnly" size="xs" color="gray" variant="outline" label="收回" :disabled="busy" @click="revokeTarget = grant" />
                        </li>
                    </ul>
                </section>
                <section>
                    <p v-if="isMember && grantError" class="mb-2 text-xs text-ochre-700 dark:text-ochre-300">{{ grantError }}</p>
                    <p v-if="isCoinOnly" class="mb-2 text-xs text-steel-600 dark:text-steel-300">只送模幣的券{{ isMember ? '發放時' : '輸入代碼時' }}直接入帳，不能收回；要扣回請到會員詳細資料調整模幣。</p>
                    <h3 class="mb-2 font-bold text-steel-800 dark:text-steel-100">{{ isCoinOnly ? '領取紀錄' : '使用紀錄' }}（{{ detail.redemptions.length }} 筆<template v-if="releasedCount">，其中 {{ releasedCount }} 筆已退回</template>）</h3>
                    <p v-if="releasedCount" class="mb-2 text-xs text-steel-600 dark:text-steel-300">確認入帳前取消的訂單會退回優惠券，不算已使用次數。</p>
                    <p v-if="!detail.redemptions.length" class="text-sm text-steel-600 dark:text-steel-300">{{ isCoinOnly ? '還沒有人領取。' : '還沒有訂單使用。' }}</p>
                    <ul v-else class="divide-y divide-steel-200 text-sm dark:divide-steel-700">
                        <li v-for="redemption in detail.redemptions" :key="redemption.id" class="flex items-center justify-between gap-3 py-2">
                            <span class="min-w-0">
                                <NuxtLink v-if="redemption.orderNo" :to="getAdminOrderPath(redemption.orderNo)" class="text-main-700 underline dark:text-main-300">{{ redemption.orderNo }}</NuxtLink>
                                <span v-else class="text-steel-800 dark:text-steel-100">領取模幣</span>
                                <TruncateText :text="`${formatOrderTime(redemption.createdAt)}・${redemption.email}`" class="text-xs text-steel-600 dark:text-steel-300" />
                            </span>
                            <span class="flex shrink-0 items-center gap-2">
                                <UBadge v-if="redemption.releasedAt" color="gray" variant="subtle" size="xs" :label="`已退回 ${formatDateYYYYMMDD(redemption.releasedAt)}`" />
                                <span v-if="!redemption.orderNo" class="text-steel-800 dark:text-steel-100"><CoinAmount :amount="coupon.coinBonus" prefix="+" /></span>
                                <span v-else :class="redemption.releasedAt ? 'text-steel-600 line-through dark:text-steel-300' : 'text-steel-800 dark:text-steel-100'">−NT$ {{ redemption.discount.toLocaleString('en-US') }}</span>
                            </span>
                        </li>
                    </ul>
                </section>
            </div>

            <template #footer>
                <UButton label="關閉" color="gray" variant="outline" :disabled="busy" @click="isOpen = false" />
            </template>
        </ModalLayout>

        <CouponGrantModal v-if="isMember" v-model="showGrant" :coupon="coupon" :detail="detail" @granted="onGranted" />
        <ConfirmModal
            :model-value="!!revokeTarget"
            title="收回優惠券"
            :description="`確定要收回發給 ${revokeTarget?.email ?? ''} 的優惠券？收回後對方就不能再使用，已成立的訂單不受影響。`"
            confirm-label="收回"
            danger
            :loading="busy"
            @update:model-value="(open) => { if (!open) revokeTarget = null }"
            @confirm="revoke"
        />
    </UModal>
</template>

<script setup lang="ts">
import useCouponAPI from '~/composables/api/useCouponAPI'
import { CouponDistribution, type AdminCoupon, type AdminCouponDetail, type AdminCouponGrant, type CouponGrantResult } from '~/types/coupon'
import { formatOrderTime, getAdminOrderPath } from '~/utils/order'
import { getCouponGrantError, isCoinOnlyCoupon } from '~/utils/coupon'

// 站長看單張優惠券的發放名單（會員專屬券）與使用紀錄；發放、收回後通知父層更新列表的人數
// 只送模幣的券：使用紀錄是沒有訂單的領取紀錄（顯示領取當下的 Email 與入帳枚數），發放後不能收回
const props = defineProps<{ coupon: AdminCoupon }>()
const emit = defineEmits<{ changed: [detail: AdminCouponDetail] }>()
const isOpen = defineModel<boolean>({ default: false })

const { getCouponDetail, revokeCouponGrant } = useCouponAPI()
const { formatDateYYYYMMDD } = useDate()
const { sendToast } = useMyToast()

const isMember = computed(() => props.coupon.distribution === CouponDistribution.會員專屬)
const isCoinOnly = computed(() => isCoinOnlyCoupon(props.coupon))
const grantError = computed(() => getCouponGrantError(props.coupon)) //不能發放時停用按鈕並說明原因
const detail = ref<AdminCouponDetail | null>(null)
const releasedCount = computed(() => detail.value?.redemptions.filter(redemption => redemption.releasedAt).length ?? 0)
const loadFailed = ref(false)
const busy = ref(false)
const showGrant = ref(false)
const revokeTarget = ref<AdminCouponGrant | null>(null)

watch(isOpen, async (open) => {
    if (!open) return
    detail.value = null
    loadFailed.value = false
    const result = await getCouponDetail(props.coupon.id)
    loadFailed.value = !result
    detail.value = result
}, { immediate: true })

function onGranted(result: CouponGrantResult) {
    detail.value = result.detail
    emit('changed', result.detail)
}

async function revoke() {
    if (!revokeTarget.value) return
    busy.value = true
    const result = await revokeCouponGrant(props.coupon.id, revokeTarget.value.id)
    busy.value = false
    revokeTarget.value = null
    if (!result) return
    detail.value = result
    emit('changed', result)
    sendToast({ title: '已收回優惠券', color: 'green', icon: 'i-heroicons-information-circle' })
}
</script>
