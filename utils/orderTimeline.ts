import { OrderStatus, PaymentMethod, type Order } from "~/types/order"
import { isCvsShipping, isDigitalOrder, isMyshipShipping } from "./order"
import { ShippingMethod } from "~/data/shop"

// 買家訂單頁的進度時間軸：依取貨方式列出各步驟，時間取自訂單上的時間欄位
export type OrderTimelineStep = {
  key: string
  label: string
  time: string | null //沒有記錄時間的步驟（例如賣貨便開立賣場）為 null
  done: boolean
  current: boolean //下一個要等待完成的步驟
}

export type TimelineOrder = Pick<Order, 'status' | 'shippingMethod' | 'paymentMethod' | 'createdAt' | 'transferAt' | 'paidAt'
  | 'shippedAt' | 'arrivedAt' | 'completedAt' | 'cancelledAt' | 'meetupDate' | 'myshipUrl'>

type DraftStep = { key: string, label: string, time: string | null, done: boolean, optional?: boolean }

export function getOrderTimeline(order: TimelineOrder): OrderTimelineStep[] {
  const myship = isMyshipShipping(order.shippingMethod)
  const steps: DraftStep[] = [{ key: 'created', label: '下單', time: order.createdAt, done: true }]

  if (order.paymentMethod === PaymentMethod.賣貨便 || myship) {
    steps.push({ key: 'myship', label: '賣家開立賣貨便賣場', time: null, done: !!order.myshipUrl })
    steps.push({ key: 'paid', label: '賣家確認付款', time: order.paidAt, done: !!order.paidAt })
  }
  else {
    steps.push({ key: 'transfer', label: '回報匯款', time: order.transferAt, done: !!order.transferAt })
    steps.push({ key: 'paid', label: '賣家確認入帳', time: order.paidAt, done: !!order.paidAt })
  }

  if (isDigitalOrder(order)) {
    //數位套件：確認入帳時同時派發，訂單直接完成
    steps.push({ key: 'completed', label: '派發套件到帳號', time: order.completedAt, done: !!order.completedAt })
  }
  else if (order.shippingMethod === ShippingMethod.面交) {
    steps.push({ key: 'meetup', label: '約定面交時間', time: order.meetupDate, done: !!order.meetupDate })
    steps.push({ key: 'completed', label: '面交完成', time: order.completedAt, done: !!order.completedAt })
  }
  else {
    steps.push({ key: 'shipped', label: '出貨', time: order.shippedAt, done: !!order.shippedAt })
    //已到店只有交貨便／店到店，且站長可能直接標記完成而跳過，跳過時不顯示
    if (isCvsShipping(order.shippingMethod)) steps.push({ key: 'arrived', label: '到達取件門市', time: order.arrivedAt, done: !!order.arrivedAt, optional: true })
    steps.push({ key: 'completed', label: '取貨完成', time: order.completedAt, done: !!order.completedAt })
  }

  //後面的步驟已完成時，前面沒有時間紀錄的步驟也算完成（可略過的步驟直接拿掉）
  let laterDone = false
  const resolved: DraftStep[] = []
  for (const step of [...steps].reverse()) {
    if (!step.done && laterDone) {
      if (step.optional) continue
      step.done = true
    }
    laterDone ||= step.done
    resolved.unshift(step)
  }

  //取消／退款：只留下已完成的步驟，最後接上取消或退款
  if (order.status === OrderStatus.已取消 || order.status === OrderStatus.已退款) {
    const ended = resolved.filter(step => step.done)
    ended.push({ key: 'cancelled', label: order.status === OrderStatus.已退款 ? '已退款' : '已取消', time: order.cancelledAt, done: true })
    return ended.map(step => ({ ...stripOptional(step), current: false }))
  }

  const currentIndex = resolved.findIndex(step => !step.done)
  return resolved.map((step, index) => ({ ...stripOptional(step), current: index === currentIndex }))
}

function stripOptional({ optional: _optional, ...step }: DraftStep) {
  return step
}
