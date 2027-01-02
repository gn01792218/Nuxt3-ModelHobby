import { CVS_TRACKING_LINKS, MYSHIP_HOST, SHOP_RULES, ShippingMethod, type CvsShippingMethod } from "~/data/shop"
import { OrderStatus, type Order, type ShopPaymentInfo } from "~/types/order"
import { formatOrderTime, getMapSearchUrl, getOrderStatusLabel, getShippingMethodLabel, isCvsShipping, isDigitalOrder, isMyshipShipping } from "./order"
import { KIT_NO_REFUND_NOTICE } from "./kitShop"
import { isPaymentInfoConfigured, maskAccountNo } from "./shopPaymentInfo"
import { mailBrand } from "./siteSetting"
import { formatCoins } from "./coin"

// 訂單通知信的內容（純文字，不輸出 HTML，避免買家填的文字被當成 HTML）；寄送在 server/utils/orderMail.ts
export enum OrderMailEvent {
  下單 = 'created',
  站長新訂單 = 'owner-created',
  站長收到匯款回報 = 'owner-transfer-reported',
  確認入帳 = 'payment-confirmed',
  已出貨 = 'shipped',
  已到店 = 'arrived',
  約定面交 = 'meetup-set',
  面交已更新 = 'meetup-updated',
  已取消 = 'cancelled',
  站長訂單取消 = 'owner-cancelled',
  逾期取消 = 'expired',
  已退款 = 'refunded',
  追加運費 = 'extra-fee',
  站長收到補匯回報 = 'owner-extra-fee-reported',
  站長買家確認收貨 = 'owner-completed',
  收款帳號更新 = 'payment-info-updated',
  賣貨便連結 = 'myship-link',
}

type MailOrder = Pick<Order, 'orderNo' | 'status' | 'itemsTotal' | 'shippingFee' | 'extraShippingFee' | 'extraFeeNote' | 'total' | 'receiverName'
  | 'shippingMethod' | 'cvsStoreId' | 'cvsStoreName' | 'meetupNote' | 'meetupDate' | 'meetupPlace' | 'trackingNo' | 'transferLast5' | 'transferAt'
  | 'expiresAt' | 'cancelReason' | 'note'> & Partial<Pick<Order, 'discount' | 'couponTitle' | 'coinUsed' | 'coinReward' | 'couponCoinReward' | 'myshipUrl' | 'receiverEmail'>>
  & { items: (Pick<Order['items'][number], 'title' | 'unitPrice' | 'quantity'> & Partial<Pick<Order['items'][number], 'addOnQuantity' | 'addOnDiscount' | 'addOnTitle'>>)[] }

export type OrderMailContext = {
  orderUrl: string //買家訂單頁或站長訂單管理頁網址
  paymentInfo?: ShopPaymentInfo | null
  brand?: string //主旨開頭用的網站簡稱（網站設定），沒給用預設
  pokeChances?: number //確認入帳時送的洞洞樂次數（0 或沒給就不提）
  pokeUrl?: string //洞洞樂頁網址
}

const money = (value: number) => `NT$ ${value.toLocaleString('en-US')}`
const formatTime = formatOrderTime

// 主旨與內文都去掉換行與控制字元（主旨含買家填的文字時避免標頭注入）
function oneLine(text: string): string {
  // eslint-disable-next-line no-control-regex
  return text.replace(/[\u0000-\u001F\u007F]+/g, ' ').trim()
}

// 訂單完成後回饋的模幣（商品回饋＋優惠券加碼）：出貨、到店、確認入帳的信提醒買家何時入帳（寄送的按「確認收貨」，面交由站長完成面交）
function coinRewardLines(order: MailOrder): string[] {
  const total = (order.coinReward ?? 0) + (order.couponCoinReward ?? 0)
  if (total <= 0) return []
  const when = order.shippingMethod === ShippingMethod.面交 ? '面交完成' : '訂單完成（確認收貨）'
  return [`${when}後會回饋 ${formatCoins(total)}，可在下次結帳折抵商品金額。`]
}

// 確認收款前取消的訂單會退回優惠券（server/utils/coupon.ts 的 releaseCouponRedemption），取消通知信告訴買家可以再用
function couponReturnedLines(order: MailOrder): string[] {
  return order.couponTitle ? [`這筆訂單使用的優惠券「${oneLine(order.couponTitle)}」已退回，在優惠期限內可再使用。`] : []
}

function itemsBlock(order: MailOrder): string[] {
  return [
    '【訂購商品】',
    ...order.items.map(item => `・${oneLine(item.title)} × ${item.quantity}（${money(item.unitPrice)} / 件）${item.addOnDiscount
      ? `，加購優惠${item.addOnTitle ? `「${oneLine(item.addOnTitle)}」` : ''} ${item.addOnQuantity} 件 -${money(item.addOnDiscount)}`
      : ''}`),
    `商品總額：${money(order.itemsTotal)}`,
    ...(isDigitalOrder(order) ? [] : [`運費：${money(order.shippingFee)}`]),
    ...(order.discount ? [`優惠折抵${order.couponTitle ? `（${oneLine(order.couponTitle)}）` : ''}：-${money(order.discount)}`] : []),
    ...(order.coinUsed ? [`模幣折抵（${formatCoins(order.coinUsed)}）：-${money(order.coinUsed)}`] : []),
    ...(order.extraShippingFee ? [`追加運費：${money(order.extraShippingFee)}${order.extraFeeNote ? `（${oneLine(order.extraFeeNote)}）` : ''}`] : []),
    `應付總額：${money(order.total)}`,
  ]
}

function shippingBlock(order: MailOrder): string[] {
  if (isDigitalOrder(order)) {
    return ['【取得方式】', '數位套件：賣家確認入帳後直接派發到您的帳號，到網站的「我的禮物」就能拆開組裝。', `${KIT_NO_REFUND_NOTICE}。`]
  }
  if (isMyshipShipping(order.shippingMethod)) {
    return ['【取貨方式】', `${getShippingMethodLabel(order.shippingMethod)}（取件門市於賣貨便下單時選擇）`]
  }
  if (isCvsShipping(order.shippingMethod)) {
    return ['【取貨方式】', `${getShippingMethodLabel(order.shippingMethod)}：${oneLine(order.cvsStoreName ?? '')}（店號 ${order.cvsStoreId ?? ''}）`]
  }
  return [
    '【取貨方式】',
    `${getShippingMethodLabel(order.shippingMethod)}，希望的區域／時段：${oneLine(order.meetupNote ?? '')}`,
    ...(order.meetupDate ? [`約定時間：${formatTime(order.meetupDate)}`] : []),
    ...(order.meetupPlace ? [`約定地點：${oneLine(order.meetupPlace)}`, `地圖：${getMapSearchUrl(order.meetupPlace)}`] : []),
  ]
}

function paymentBlock(info: ShopPaymentInfo | null | undefined, amount: number, deadline?: string | null): string[] {
  if (!info?.accountNo) return ['【匯款資訊】', '賣家尚未設定收款帳號，請到訂單頁查看或聯絡賣家。']
  return [
    '【匯款資訊】',
    `銀行：${info.bankCode} ${info.bankName}`,
    `帳號：${info.accountNo}`,
    `戶名：${info.accountName}`,
    `應匯金額：${money(amount)}`,
    ...(deadline ? [`匯款期限：${formatTime(deadline)}（逾期未回報匯款，訂單會自動取消）`] : []),
    '匯款後請到訂單頁回報匯款帳號末五碼與匯款時間。',
  ]
}

// 賣貨便的付款說明：只接受線上付款、連結網域，避免買家選了取貨付款或點到假連結
function myshipBlock(order: MailOrder): string[] {
  return [
    '【賣貨便付款】',
    `賣場連結：${order.myshipUrl ?? ''}`,
    `應付金額：${money(order.total)}`,
    ...(order.expiresAt ? [`付款期限：${formatTime(order.expiresAt)}（逾期未付款，賣家可能取消訂單）`] : []),
    '付款方式請選線上付款（信用卡等），不接受取貨付款；賣家確認付款後才會出貨。',
    `賣場連結一定是 https://${MYSHIP_HOST}/ 開頭，其他網址請勿點擊並聯絡賣家。`,
  ]
}

// 待匯款訂單要匯的金額與期限：待付款匯總額（有期限），已付款後追加運費只匯追加的金額
function pendingPaymentBlock(info: ShopPaymentInfo | null | undefined, order: MailOrder): string[] {
  const unpaid = order.status === OrderStatus.待付款
  return paymentBlock(info, unpaid ? order.total : order.extraShippingFee, unpaid ? order.expiresAt : null)
}

// 站長信件附上買家的帳號 Email：信件設了 Reply-To，直接回覆就會寄給買家
function ownerContactLines(order: MailOrder): string[] {
  const email = order.receiverEmail ? oneLine(order.receiverEmail) : ''
  return email ? ['', `買家 Email：${email}（直接回覆此信即可寄給買家）`] : []
}

export function buildOrderMail(event: OrderMailEvent, order: MailOrder, context: OrderMailContext): { subject: string, text: string } {
  const head = `訂單編號：${order.orderNo}`
  const link = `訂單頁面：${context.orderUrl}`
  const brand = mailBrand(context.brand)
  const body = (title: string, lines: string[]) => ({
    subject: oneLine(`【${brand}】${title}（${order.orderNo}）`),
    text: [`${order.receiverName ? `${oneLine(order.receiverName)} ` : ''}您好：`, '', ...lines, '', head, link, '', '此信由系統自動寄出，請勿直接回覆。'].join('\n'),
  })
  const ownerBody = (title: string, lines: string[]) => ({
    subject: oneLine(`【${brand}站長】${title}（${order.orderNo}）`),
    text: [...lines, '', head, `訂單狀態：${getOrderStatusLabel(order.status)}`, link, ...ownerContactLines(order)].join('\n'),
  })

  switch (event) {
    case OrderMailEvent.下單:
      if (isMyshipShipping(order.shippingMethod)) {
        return body('訂單已成立，賣家將寄送賣貨便連結', [
          '感謝您的訂購，訂單已成立，商品已為您保留。',
          `賣家會為您開立 7-11 賣貨便賣場，連結會再寄信通知並顯示在訂單頁；收到後請於 ${SHOP_RULES.paymentDeadlineHours} 小時內在賣貨便下單並以線上付款完成付款（不接受取貨付款）。`,
          ...(order.expiresAt ? [`賣家若未在 ${formatTime(order.expiresAt)} 前開立賣場，訂單會自動取消並釋出商品。`] : []),
          '',
          ...itemsBlock(order),
          '',
          ...shippingBlock(order),
        ])
      }
      return body('訂單已成立，請於期限內匯款', [
        isDigitalOrder(order) ? '感謝您的購買，訂單已成立，套件已為您保留；確認入帳後會直接派發到您的帳號。' : '感謝您的訂購，訂單已成立，商品已為您保留。',
        '',
        ...paymentBlock(context.paymentInfo, order.total, order.expiresAt),
        '',
        ...itemsBlock(order),
        '',
        ...shippingBlock(order),
      ])
    case OrderMailEvent.站長新訂單:
      return ownerBody(isMyshipShipping(order.shippingMethod) ? '新訂單（賣貨便，請開立賣場）' : isDigitalOrder(order) ? '新訂單（數位套件）' : '新訂單', [
        ...(order.receiverName ? [`買家：${oneLine(order.receiverName)}`] : []),
        ...(isMyshipShipping(order.shippingMethod)
          ? [
            `請開立賣貨便賣場（應付金額 ${money(order.total)}，付款方式只開線上付款），再到訂單管理按「提供賣場連結」。`,
            ...(order.expiresAt ? [`請在 ${formatTime(order.expiresAt)} 前提供，逾時訂單會自動取消。`] : []),
          ]
          : []),
        ...itemsBlock(order),
        ...shippingBlock(order),
        ...(order.note ? [`買家備註：${oneLine(order.note)}`] : []),
      ])
    case OrderMailEvent.站長收到匯款回報:
      return ownerBody('買家已回報匯款，請確認入帳', [
        `應收金額：${money(order.total)}`,
        `匯款帳號末五碼：${order.transferLast5 ?? ''}`,
        `匯款時間：${formatTime(order.transferAt)}`,
      ])
    case OrderMailEvent.確認入帳: {
      const paidBy = isMyshipShipping(order.shippingMethod) ? '付款' : '匯款'
      return body(`已確認收到您的${paidBy}`, [
        `已確認收到您的${paidBy}，商品會盡快為您安排。`,
        order.shippingMethod === ShippingMethod.面交 ? '賣家會與您聯繫約定面交時間地點。' : '出貨後會再寄信通知。',
        ...coinRewardLines(order),
        ...(context.pokeChances ? ['', `這筆訂單另外送您 ${context.pokeChances} 次洞洞樂機會，快去戳戳看：${context.pokeUrl ?? ''}`] : []),
        '',
        ...itemsBlock(order),
      ])
    }
    case OrderMailEvent.已出貨:
      return body('商品已出貨', [
        order.trackingNo ? `商品已寄出，寄件單號：${order.trackingNo}` : '商品已透過賣貨便寄出，配送進度可在賣貨便查詢。',
        ...(isCvsShipping(order.shippingMethod)
          ? [`配送進度可用寄件單號在 ${CVS_TRACKING_LINKS[order.shippingMethod as CvsShippingMethod].label} 查詢：${CVS_TRACKING_LINKS[order.shippingMethod as CvsShippingMethod].url}`, '商品到店後賣家會再寄信通知您。']
          : []),
        `請於到店後 ${SHOP_RULES.cvsPickupDays} 天內取貨，取貨後請到訂單頁按「確認收貨」。`,
        ...coinRewardLines(order),
        '',
        ...shippingBlock(order),
      ])
    case OrderMailEvent.已到店:
      return body('商品已到店，請盡快取貨', [
        `商品已送達取件門市，請於 ${SHOP_RULES.cvsPickupDays} 天內攜帶證件取貨（實際期限以超商簡訊為準），逾期未取會退回。`,
        ...(order.trackingNo ? [`寄件單號：${order.trackingNo}`] : []),
        '取貨後請到訂單頁按「確認收貨」。',
        ...coinRewardLines(order),
        '',
        ...shippingBlock(order),
      ])
    case OrderMailEvent.約定面交:
      return body('面交時間地點已約定', [...shippingBlock(order)])
    case OrderMailEvent.面交已更新:
      return body('面交時間地點已更新', ['面交時間或地點已更新，請以這封信為準。', '', ...shippingBlock(order)])
    case OrderMailEvent.已取消:
      return body('訂單已取消', [
        '您的訂單已取消，保留的商品已釋出。',
        ...(order.cancelReason ? [`原因：${oneLine(order.cancelReason)}`] : []),
        ...couponReturnedLines(order),
      ])
    case OrderMailEvent.站長訂單取消:
      return ownerBody('訂單已取消', [
        order.status === OrderStatus.已取消 ? '保留的商品已釋出。' : '',
        ...(order.cancelReason ? [`原因：${oneLine(order.cancelReason)}`] : []),
      ])
    case OrderMailEvent.逾期取消:
      if (isMyshipShipping(order.shippingMethod)) {
        return body('訂單已自動取消', [
          '很抱歉，賣家未能在期限內為您開立賣貨便賣場，訂單已自動取消，保留的商品已釋出，您沒有任何款項需要支付。',
          ...couponReturnedLines(order),
          '如仍需要，歡迎重新下單或聯絡賣家。',
        ])
      }
      return body('訂單逾期未匯款，已自動取消', [
        `訂單超過 ${SHOP_RULES.paymentDeadlineHours} 小時未回報匯款，已自動取消，保留的商品已釋出。`,
        ...couponReturnedLines(order),
        '如仍需要，歡迎重新下單。',
      ])
    case OrderMailEvent.已退款:
      return body('訂單已退款', [
        isMyshipShipping(order.shippingMethod)
          ? '您的訂單已取消並退款，退款依賣貨便的退款流程處理，如有問題請聯絡賣家。'
          : '您的訂單已取消並退款，退款會匯回您原本的匯款帳戶，如有問題請聯絡賣家。',
        ...(order.cancelReason ? [`原因：${oneLine(order.cancelReason)}`] : []),
      ])
    case OrderMailEvent.追加運費:
      return body('訂單需追加運費', [
        `因「${oneLine(order.extraFeeNote ?? '')}」，需追加運費 ${money(order.extraShippingFee)}。`,
        order.status === OrderStatus.待付款
          ? '追加運費已併入應付總額，匯款期限重新計算。'
          : '請補匯追加運費後到訂單頁回報，補足前無法出貨；不同意可聯絡賣家取消訂單並全額退款。',
        '',
        ...pendingPaymentBlock(context.paymentInfo, order),
      ])
    case OrderMailEvent.收款帳號更新:
      return body('收款帳號已更新', [
        '賣家已更新收款帳號，尚未匯款的話請匯到以下帳戶；帳號以訂單頁顯示的為準。',
        '如果已經匯到先前的帳戶，請照常到訂單頁回報，並聯絡賣家確認。',
        '',
        ...pendingPaymentBlock(context.paymentInfo, order),
      ])
    case OrderMailEvent.賣貨便連結:
      return body('賣貨便賣場已開立，請於期限內付款', [
        '賣家已為您開立 7-11 賣貨便賣場，請點以下連結下單並付款；如果先前收過連結，請以這封信為準。',
        '',
        ...myshipBlock(order),
        '',
        ...itemsBlock(order),
      ])
    case OrderMailEvent.站長收到補匯回報:
      return ownerBody('買家已回報補匯運費', [`追加運費：${money(order.extraShippingFee)}`])
    case OrderMailEvent.站長買家確認收貨:
      return ownerBody('買家已確認收貨', ['訂單已完成。'])
  }
}

// 收款帳號變更時寄給站長的通知（帳號只寫末四碼）：站長登入被盜、帳號被改掉時能馬上發現
export function buildPaymentInfoChangedMail(
  before: ShopPaymentInfo,
  after: ShopPaymentInfo,
  context: { changedAt: Date, notifiedOrders: number, settingUrl: string, brand?: string },
): { subject: string, text: string } {
  const describe = (info: ShopPaymentInfo) => isPaymentInfoConfigured(info)
    ? `${info.bankCode} ${oneLine(info.bankName)}，帳號${maskAccountNo(info.accountNo)}，戶名 ${oneLine(info.accountName)}`
    : '（未設定）'
  return {
    subject: oneLine(`【${mailBrand(context.brand)}站長】收款帳號已變更`),
    text: [
      `收款帳號在 ${formatTime(context.changedAt)} 被修改。`,
      '',
      `修改前：${describe(before)}`,
      `修改後：${describe(after)}`,
      ...(context.notifiedOrders ? ['', `已寄信通知 ${context.notifiedOrders} 筆待匯款訂單的買家改匯到新帳號。`] : []),
      '',
      '如果不是你本人修改的，請立刻登入改回正確帳號並更換密碼。',
      `設定頁面：${context.settingUrl}`,
    ].join('\n'),
  }
}
