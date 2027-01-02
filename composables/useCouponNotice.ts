// 優惠券與購物金頁裡目前可以用的張數與購物金餘額（全站共用一份）：頭像選單「優惠券與購物金」旁的數字與下方的餘額讀這裡；只在瀏覽器端背景讀取，換帳號或登出時清空
// 開頁與換頁時由頭像選單的會員摘要（useMemberSummary）一起讀；優惠券與購物金頁讀到清單後直接更新，兩邊數字一致
export default () => {
    const { user } = useUser()
    const usableCoupons = useState<number>('coupon-usable', () => 0)
    const usableCouponsUserId = useState<string | null>('coupon-usable-user', () => null)
    const storeCredit = useState<number>('store-credit-balance', () => 0) //購物金餘額，頭像選單顯示在連結下方

    // 換帳號或登出：上一個帳號的數字先歸零
    function resetCouponNoticeIfUserChanged() {
        if (usableCouponsUserId.value !== (user.value?.id ?? null)) {
            usableCoupons.value = 0
            storeCredit.value = 0
        }
        if (!user.value) usableCouponsUserId.value = null
    }

    function setCouponNotice(count: number, credit?: number) {
        usableCoupons.value = Math.max(0, count)
        if (credit !== undefined) storeCredit.value = credit
        usableCouponsUserId.value = user.value?.id ?? null
    }

    return { usableCoupons, storeCredit, setCouponNotice, resetCouponNoticeIfUserChanged }
}
