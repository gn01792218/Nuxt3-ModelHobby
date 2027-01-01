// 我的優惠券裡目前可以用的張數（全站共用一份）：頭像選單「我的優惠券」旁的數字讀這裡；只在瀏覽器端背景讀取，換帳號或登出時清空
// 開頁與換頁時由頭像選單的會員摘要（useMemberSummary）一起讀；我的優惠券頁讀到清單後直接更新，兩邊數字一致
export default () => {
    const { user } = useUser()
    const usableCoupons = useState<number>('coupon-usable', () => 0)
    const usableCouponsUserId = useState<string | null>('coupon-usable-user', () => null)

    // 換帳號或登出：上一個帳號的數字先歸零
    function resetCouponNoticeIfUserChanged() {
        if (usableCouponsUserId.value !== (user.value?.id ?? null)) usableCoupons.value = 0
        if (!user.value) usableCouponsUserId.value = null
    }

    function setCouponNotice(count: number) {
        usableCoupons.value = Math.max(0, count)
        usableCouponsUserId.value = user.value?.id ?? null
    }

    return { usableCoupons, setCouponNotice, resetCouponNoticeIfUserChanged }
}
