import type { AdminOrder, CheckoutData, CheckoutRequest, CheckoutStatus, Order, OrderActionRequest, OrderDetailResponse, PaymentAccountInput, PaymentAccountSetting } from "~/types/order";
import useApiBase from "./useApiBase";
import useShopAPI from "./useShopAPI";

// 購物車結帳與訂單：訂單含收件人個資，一律在瀏覽器端抓（不走 SSR）
export default () => {
  const { fetchApiBase } = useApiBase()
  //下單、取消、退款等會改變商品剩餘數量，成功後讓首頁、商店的公開列表下次換頁時重抓
  const { invalidateListingsCache } = useShopAPI()

  //買家：結帳狀態（賣家是否已設定收款帳號、尚未確認付款的訂單筆數與件數），數位套件結帳視窗用
  async function getCheckoutStatus() {
    return await fetchApiBase(`/api/shop/checkout-status`, "get") as CheckoutStatus | null
  }
  //買家：結帳頁一次載入商品（不經 CDN 快取）、結帳狀態、運費級距表、加購活動與全站休假設定；每次進頁面、重試、下單失敗後都重抓
  async function getCheckoutData() {
    return await fetchApiBase(`/api/shop/checkout-data`, "get") as CheckoutData | null
  }
  async function createOrder(payload: CheckoutRequest) {
    const result = await fetchApiBase(`/api/shop/orders`, "post", payload) as { orderNo: string } | null
    if (result) invalidateListingsCache()
    return result
  }
  async function getMyOrders() {
    return await fetchApiBase(`/api/shop/orders`, "get") as Order[] | null
  }
  //訂單明細：錯誤（找不到、未登入）由頁面顯示，不跳通知
  async function getOrder(orderNo: string) {
    return await fetchApiBase(`/api/shop/orders/${orderNo}`, "get", undefined, undefined, { silentError: true }) as OrderDetailResponse | null
  }
  async function runBuyerOrderAction(orderNo: string, payload: OrderActionRequest) {
    const result = await fetchApiBase(`/api/shop/orders/${orderNo}/action`, "post", payload) as OrderDetailResponse | null
    if (result) invalidateListingsCache()
    return result
  }

  //站長：訂單管理
  async function getAdminOrders() {
    return await fetchApiBase(`/api/shop/admin/orders`, "get") as AdminOrder[] | null
  }
  async function runAdminOrderAction(orderNo: string, payload: OrderActionRequest) {
    const result = await fetchApiBase(`/api/shop/admin/orders/${orderNo}/action`, "post", payload) as AdminOrder | null
    if (result) invalidateListingsCache()
    return result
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
    getCheckoutData,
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
