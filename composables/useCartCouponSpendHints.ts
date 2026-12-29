import useCouponAPI from "~/composables/api/useCouponAPI"
import type { ShippingMethod } from "~/data/shop"
import type { CouponSpendProgress } from "~/types/coupon"
import type { CartItem } from "~/types/order"
import { buildSpendProgress, sortBySpendShortfall } from "~/utils/coupon"

type SpendHint = { title: string, ruleText?: string, progress: CouponSpendProgress }

// 購物車頁的優惠券湊單提示（差多少就能用）：
// - 已登入：跟結帳頁同一支試算 API（含會員專屬券與適用範圍），購物車變動後稍等再重算，避免連續改數量時一直送請求；失敗不跳通知、不顯示
// - 未登入：只能看公開宣傳的活動，用不限商品的活動與購物車商品總額（扣加購少收）計算
// shippingMethod 只影響折抵金額、不影響差多少，傳這筆訂單能選的任一種即可
export default function useCartCouponSpendHints(items: Ref<CartItem[]>, itemsTotal: Ref<number>, shippingMethod: Ref<ShippingMethod | undefined>) {
  const { user } = useUser()
  const { quoteCoupons, usePromotions } = useCouponAPI()
  const { data: promotions } = usePromotions()
  const quoted = ref<SpendHint[]>([])

  let timer: ReturnType<typeof setTimeout> | undefined
  let requestSeq = 0
  async function refresh() {
    const method = shippingMethod.value
    if (!user.value || !items.value.length || !method) {
      quoted.value = []
      return
    }
    const seq = ++requestSeq
    const result = await quoteCoupons(items.value, method, null)
    if (seq !== requestSeq) return
    quoted.value = result ? sortBySpendShortfall(result.unavailable) : []
  }
  if (import.meta.client) {
    watch([items, shippingMethod, user], () => {
      clearTimeout(timer)
      timer = setTimeout(refresh, 600)
    }, { deep: true, immediate: true })
    onBeforeUnmount(() => clearTimeout(timer))
  }

  const hints = computed<SpendHint[]>(() => {
    if (user.value) return quoted.value
    if (!items.value.length) return []
    return sortBySpendShortfall((promotions.value ?? [])
      .filter(promotion => promotion.scopeAll)
      .map(promotion => ({ title: promotion.title, ruleText: promotion.ruleText, progress: buildSpendProgress(promotion.minSpend ?? 0, itemsTotal.value, true) })))
  })
  return { hints }
}
