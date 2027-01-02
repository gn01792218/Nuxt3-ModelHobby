<template>
    <main class="mx-auto max-w-3xl">
        <SectionTitle title="優惠券與購物金" icon="i-heroicons-ticket" />
        <p class="mb-4 text-sm text-steel-300">結帳時符合條件的券會自動列出，每筆訂單限用一張。{{ COUPON_REFUND_NOTICE }}</p>
        <StoreCreditPanel :summary="storeCredit" />
        <div v-if="coupons === null" class="py-16 text-center text-steel-300">{{ loadFailed ? '載入失敗，請重新整理' : '載入中…' }}</div>
        <div v-else-if="!coupons.member.length && !coupons.sitewide.length" class="py-16 text-center text-steel-300">
            <p class="mb-4">目前沒有可用的優惠券。</p>
            <UButton to="/shop" color="primary" label="去逛逛商品" />
        </div>
        <template v-else>
            <section aria-labelledby="member-coupons-title" class="mb-8">
                <h2 id="member-coupons-title" class="mb-2 text-base font-bold text-ochre-200">我的專屬券</h2>
                <p v-if="!coupons.member.length" class="text-sm text-steel-300">目前沒有賣家發給你的專屬券。</p>
                <CouponMyCouponList v-else :coupons="coupons.member" />
            </section>
            <section aria-labelledby="sitewide-coupons-title">
                <h2 id="sitewide-coupons-title" class="mb-2 text-base font-bold text-ochre-200">全站優惠</h2>
                <p v-if="!coupons.sitewide.length" class="text-sm text-steel-300">目前沒有全站優惠活動。</p>
                <CouponMyCouponList v-else :coupons="coupons.sitewide" auto-hint />
            </section>
        </template>
    </main>
</template>

<script setup lang="ts">
import useCouponAPI from "~/composables/api/useCouponAPI"
import type { MyCouponsResponse } from "~/types/coupon"
import type { StoreCreditSummary } from "~/types/storeCredit"
import useCouponNotice from "~/composables/useCouponNotice"
import { COUPON_REFUND_NOTICE, countUsableMyCoupons } from "~/utils/coupon"

// 優惠券與購物金（限登入）：上方是購物金餘額與異動（有才顯示），下面是站長發給本人的專屬券，以及全站優惠（宣傳中的公開優惠碼、自動套用活動）；兩區都依本人的使用紀錄標狀態，可用的排前面
const { getMyCoupons, getMyStoreCredit } = useCouponAPI()
const { setCouponNotice, storeCredit: storeCreditNotice } = useCouponNotice()
const coupons = ref<MyCouponsResponse | null>(null)
const loadFailed = ref(false)
const storeCredit = ref<StoreCreditSummary | null>(null)
onMounted(async () => {
    getMyStoreCredit().then((result) => {
        storeCredit.value = result
        //頭像選單下方的購物金餘額跟著同步
        if (result) storeCreditNotice.value = result.balance
    })
    const result = await getMyCoupons()
    loadFailed.value = !result
    coupons.value = result
    //頭像選單「優惠券與購物金」旁的數字跟著這一頁讀到的同步
    if (result) setCouponNotice(countUsableMyCoupons(result))
})

usePageSeo(() => ({ title: '優惠券與購物金' }))
</script>
