import type { AdminOrder, CheckoutRequest, Order, OrderActionRequest, OrderDetailResponse, PaymentAccountInput, PaymentAccountSetting } from "~/types/order";
import useApiBase from "./useApiBase";

// 購物車結帳與訂單：訂單含收件人個資，一律在瀏覽器端抓（不走 SSR）
export default () => {
  const { fetchApiBase } = useApiBase()

  //買家：結帳頁狀態（賣家是否已設定收款帳號、尚未確認付款的訂單筆數與件數）
  async function getCheckoutStatus() {
    return await fetchApiBase(`/api/shop/checkout-status`, "get") as { paymentReady: boolean, pendingOrders: number, maxPendingOrders: number, heldQuantity: number, maxHeldQuantity: number, pendingMyshipOrders: number, maxPendingMyshipOrders: number } | null
  }
  async function createOrder(payload: CheckoutRequest) {
    return await fetchApiBase(`/api/shop/orders`, "post", payload) as { orderNo: string } | null
  }
  async function getMyOrders() {
    return await fetchApiBase(`/api/shop/orders`, "get") as Order[] | null
  }
  //訂單明細：錯誤（找不到、未登入）由頁面顯示，不跳通知
  async function getOrder(orderNo: string) {
    return await fetchApiBase(`/api/shop/orders/${orderNo}`, "get", undefined, undefined, { silentError: true }) as OrderDetailResponse | null
  }
  async function runBuyerOrderAction(orderNo: string, payload: OrderActionRequest) {
    return await fetchApiBase(`/api/shop/orders/${orderNo}/action`, "post", payload) as OrderDetailResponse | null
  }

  //站長：訂單管理
  async function getAdminOrders() {
    return await fetchApiBase(`/api/shop/admin/orders`, "get") as AdminOrder[] | null
  }
  async function runAdminOrderAction(orderNo: string, payload: OrderActionRequest) {
    return await fetchApiBase(`/api/shop/admin/orders/${orderNo}/action`, "post", payload) as AdminOrder | null
  }

  //站長：收款帳號（可存多組、切換使用中），寫入 API 都回傳最新的整份設定
  async function getPaymentAccounts() {
    return await fetchApiBase(`/api/shop/payment-accounts`, "get") as PaymentAccountSetting | null
  }
  async function createPaymentAccount(payload: PaymentAccountInput) {
    return await fetchApiBase(`/api/shop/payment-accounts`, "post", payload) as PaymentAccountSetting | null
  }
  async function updatePaymentAccount(id: number, payload: PaymentAccountInput) {
    return await fetchApiBase(`/api/shop/payment-accounts/${id}`, "put", payload) as PaymentAccountSetting | null
  }
  async function deletePaymentAccount(id: number) {
    return await fetchApiBase(`/api/shop/payment-accounts/${id}`, "delete") as PaymentAccountSetting | null
  }
  async function activatePaymentAccount(id: number) {
    return await fetchApiBase(`/api/shop/payment-accounts/${id}/activate`, "post") as PaymentAccountSetting | null
  }
  async function deactivatePaymentAccounts() {
    return await fetchApiBase(`/api/shop/payment-accounts/deactivate`, "post") as PaymentAccountSetting | null
  }

  return {
    getCheckoutStatus,
    createOrder,
    getMyOrders,
    getOrder,
    runBuyerOrderAction,
    getAdminOrders,
    runAdminOrderAction,
    getPaymentAccounts,
    createPaymentAccount,
    updatePaymentAccount,
    deletePaymentAccount,
    activatePaymentAccount,
    deactivatePaymentAccounts,
  }
}
