// 模幣：本站回饋點數（1 模幣 = 1 元），規則與計算見 utils/coin.ts，流程見 docs/coin.md

// 異動原因：
// order-reward 訂單完成時入帳的商品回饋、coupon-reward 訂單完成時入帳的優惠券加碼、coupon-redeem 領取或被發放「只送模幣」的優惠券、
// order-use 下單折抵、order-release 訂單取消或退款退回折抵、kit-redeem 兌換數位套件、kit-revoke 站長收回兌換的套件退回、admin 站長手動調整（note 是原因）
export type CoinReason = 'order-reward' | 'coupon-reward' | 'coupon-redeem' | 'order-use' | 'order-release' | 'kit-redeem' | 'kit-revoke' | 'admin'

export interface CoinLogItem {
  id: number
  delta: number
  reason: CoinReason
  orderNo: string | null
  detail: string //補充說明：優惠券名稱、兌換的套件名稱或站長填的原因，沒有為空字串
  createdAt: string
}

// 我的模幣：餘額與最近異動
export interface CoinSummary {
  balance: number
  logs: CoinLogItem[]
}

// 結帳頁用的模幣資料（結帳資料 API 依最新設定帶來）
export interface CheckoutCoin {
  balance: number //登入者的餘額
  rewardPercent: number //全站回饋比例
  maxUsePercent: number //每筆最多折抵商品金額的百分比
}
