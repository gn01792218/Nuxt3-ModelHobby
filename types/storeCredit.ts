// 購物金異動原因：poke-buy 金錢加購洞洞樂送的同額購物金（確認入帳時）、refund 退款收回加購送的購物金、
// order-use 下單時折抵商品金額、order-release 訂單取消或退款時退回折抵的購物金
export type StoreCreditReason = 'poke-buy' | 'refund' | 'order-use' | 'order-release'

export interface StoreCreditLogItem {
  id: number
  delta: number
  reason: StoreCreditReason
  orderNo: string | null
  createdAt: string
}

// 我的購物金：餘額可能是負數（退款收回已用掉的購物金），之後入帳的先抵扣
export interface StoreCreditSummary {
  balance: number
  logs: StoreCreditLogItem[]
}
