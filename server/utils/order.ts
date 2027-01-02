import { randomBytes } from 'node:crypto'
import type { H3Event } from 'h3'
import type { Prisma } from '@prisma/client'
import { getRequestUser } from '@/server/utils/authUser'
import { prisma } from '@/server/utils/prisma'
import { applyListingSale } from '@/server/utils/listingSale'
import { lockListings } from '@/server/utils/shopListing'
import { sendOrderMails } from '@/server/utils/orderMail'
import { grantOrderCampaignKits } from '@/server/utils/kitCampaign'
import { KIT_STOCK_LOCK_TRANSACTION } from '@/server/utils/digitalKit'
import { dispatchOrderKits, sendKitDispatchMails } from '@/server/utils/kitShop'
import {
    attachPendingPokePrizes, awardOrderPokeChances, getOrderPokeChances, listOrderPokePrizes, loadPokeSettings, orderPokeHolesRelation, releaseOrderPokePrizes, revokeOrderPokeChances,
    shipOrderPokePrizes, toOrderPokePrizes,
} from '@/server/utils/pokeGame'
import { findActivePaymentInfo, lockPaymentAccountsShared } from '@/server/utils/paymentAccount'
import { applyCouponInOrder, couponListingSelect, recordCouponRedemption, releaseCouponRedemption } from '@/server/utils/coupon'
import { awardOrderPokeBuyCredit, getStoreCreditBalance, releaseOrderCredit, revokeOrderPokeBuyCredit, spendOrderCredit } from '@/server/utils/storeCredit'
import { loadShippingFeeTable } from '@/server/utils/shippingFee'
import { findSellerVacation, loadVacations } from '@/server/utils/shopVacation'
import { SITE_VACATION_SCOPE, getActiveVacation, getVacationOrderError } from '~/utils/shopVacation'
import { getEnabledShippingMethods } from '~/utils/shippingFee'
import { loadAddOnOffers, lockUsedAddOnPromotions } from '@/server/utils/addOn'
import { calculateAddOnPricing } from '~/utils/addOn'
import { getDiscountedUnitPrice, toCouponLine } from '~/utils/coupon'
import { ModelStatus, Currency } from '~/types/model'
import { SellingChannel } from '~/types/purchaseInfo'
import { ShippingMethod } from '~/data/shop'
import { ListingStatus } from '~/types/shop'
import { OrderAction, OrderStatus, PaymentMethod, type AdminOrder, type Order, type OrderActor, type OrderItemImageType, type UserHoldStatus } from '~/types/order'
import { OrderMailEvent } from '~/utils/orderMail'
import { purchaseInfoDetailsInclude } from '@/server/utils/purchaseInfoDetails'
import { canMergePurchaseInfos } from '~/utils/purchaseInfoMerge'
import {
    HOLDING_ORDER_STATUSES, MAX_PENDING_ORDERS, MEETUP_PLACE_MAX_LENGTH, ORDER_ACTION_RULES, ORDER_TEXT_MAX_LENGTH, calculateOrderAmounts, cleanOrderText, formatOrderNo, getAllowedShippingMethods, getShippingMethodError,
    getMyshipLinkDeadline, getMyshipPendingLimitMessage, getPendingLimitMessage, getHeldQuantityLimitMessage, MAX_PENDING_MYSHIP_ORDERS, getPaymentDeadline, getPaymentMethod, isMyshipShipping, parseMyshipUrl, isDigitalOrder, isOrderAction, isOrderOpen, isValidOrderNo, needsTransfer, parseExtraShippingFee, parseTrackingNo, parseTransferReport, releasesReservation, resolveOrderAction, toUserHoldStatus,
    type CheckoutInput,
} from '~/utils/order'
import { canListPurchaseInfo, getListingAvailable, getListingImages, getListingTitle, isListingPurchasable } from '~/utils/shopListing'
import { isPaymentInfoConfigured, normalizePaymentInfo } from '~/utils/shopPaymentInfo'

// 訂單（購物車結帳）的 server 端流程：建立時保留商品數量（Listing.reserved），確認入帳時才把購買紀錄改成已賣出，取消時釋放保留、退款時還原
// 一律在 transaction 內用條件式更新，資料在讀取後被改過就回 409；規則見 docs/shop.md「購物車與訂單」

const orderItemSelect = {
    id: true, listingId: true, modelId: true, kitSlug: true, title: true, unitPrice: true, quantity: true, image: true, imageType: true, meetupOnly: true,
    addOnQuantity: true, addOnDiscount: true, addOnTitle: true,
} as const

// 下單者看得到的欄位：不含站長備註、下單者 id 與庫存來源
export const orderSelect = {
    id: true, orderNo: true, status: true, itemsTotal: true, shippingFee: true, extraShippingFee: true, extraFeeNote: true, extraFeePaid: true,
    extraTransferLast5: true, extraTransferAt: true, total: true, receiverName: true, receiverPhone: true, receiverEmail: true, shippingMethod: true,
    paymentMethod: true, cvsStoreId: true, cvsStoreName: true, meetupNote: true, meetupDate: true, meetupPlace: true, trackingNo: true, myshipUrl: true, transferLast5: true, transferAt: true,
    paidAt: true, expiresAt: true, shippedAt: true, arrivedAt: true, completedAt: true, cancelledAt: true, cancelReason: true, note: true, couponTitle: true, discount: true,
    creditUsed: true, pokeBuyCount: true, pokeBuyAmount: true, noRefundAgreedAt: true, createdAt: true,
    items: { select: orderItemSelect, orderBy: { id: 'asc' } },
} as const

export const adminOrderSelect = {
    ...orderSelect,
    userId: true,
    adminNote: true,
    items: {
        select: { ...orderItemSelect, sourcePurchaseInfoId: true, soldPurchaseInfoId: true, discountShare: true, listing: { select: { alsoOnShopee: true } } },
        orderBy: { id: 'asc' },
    },
    pokeHoles: orderPokeHolesRelation, //隨單一起寄出的洞洞樂獎品（出貨時提醒打包）
} as const

type AdminOrderRow = Prisma.OrderGetPayload<{ select: typeof adminOrderSelect }>
export function toAdminOrder(row: AdminOrderRow): AdminOrder {
    const { pokeHoles, ...rest } = row
    return {
        ...rest,
        items: row.items.map(({ listing, ...item }) => ({ ...item, alsoOnShopee: listing?.alsoOnShopee ?? false })),
        pokePrizes: toOrderPokePrizes(pokeHoles),
    } as unknown as AdminOrder
}

// 訂單含收件人個資：回應一律不快取
export function setNoStore(event: H3Event) {
    setResponseHeader(event, 'Cache-Control', 'no-store')
}

export async function requireUser(event: H3Event) {
    const user = await getRequestUser(event)
    if (!user) throw createError({ statusCode: 401, message: '請先登入' })
    return user
}

// 進行中且待匯款（含待補運費）的訂單，條件與 isOrderOpen && needsTransfer 相同；收款帳號變更時用來通知這些訂單的買家
export const pendingTransferOrderWhere: Prisma.OrderWhereInput = {
    paymentMethod: PaymentMethod.匯款,
    OR: [
        { status: OrderStatus.待付款 },
        { extraFeePaid: false, status: { notIn: [OrderStatus.已完成, OrderStatus.已取消, OrderStatus.已退款] } },
    ],
}

// 訂單明細回應：待匯款（含待補運費）時才附上收款帳號
export async function getOrderDetailResponse(orderNo: string, userId: string) {
    const [order, paymentInfo] = await prisma.$transaction([
        prisma.order.findFirst({ where: { orderNo, userId }, select: orderSelect }),
        findActivePaymentInfo(),
    ])
    if (!order) throw createError({ statusCode: 404, message: '找不到這筆訂單' })
    const result = order as unknown as Order
    const showPayment = isOrderOpen(result.status) && needsTransfer(result)
    //確認入帳後才可能送過洞洞樂次數，沒入帳的不多查一次；附上的洞洞樂獎品（取消前要警告會作廢）
    const orderId = (order as { id: number }).id
    const [pokeChances, pokePrizes] = await Promise.all([result.paidAt ? getOrderPokeChances(orderId) : null, listOrderPokePrizes(orderId)])
    return { order: result, paymentInfo: showPayment ? normalizePaymentInfo(paymentInfo) : null, pokeChances, pokePrizes }
}

// 買家尚未確認付款（HOLDING_ORDER_STATUSES）的訂單筆數、待付款的賣貨便筆數與商品合計件數的查詢（回傳 Prisma 查詢本身，可放進 prisma.$transaction([...]) 跟其他讀取一起批次送出），結果用 toUserHoldStatus 整理
export function userHoldStatusQueries(userId: string, client: Prisma.TransactionClient | typeof prisma = prisma) {
    const holdingWhere = { userId, status: { in: HOLDING_ORDER_STATUSES } }
    return [
        client.order.count({ where: holdingWhere }),
        client.order.count({ where: { userId, status: OrderStatus.待付款, paymentMethod: PaymentMethod.賣貨便 } }),
        client.orderItem.aggregate({ where: { order: holdingWhere }, _sum: { quantity: true } }),
    ] as const
}

// 買家的待付款狀況：下單檢查在交易裡讀，傳入 tx（同一條連線依序查）；沒傳時用 $transaction 一次批次送出
export async function getUserHoldStatus(userId: string, tx?: Prisma.TransactionClient): Promise<UserHoldStatus> {
    const [pending, myship, held] = tx ? userHoldStatusQueries(userId, tx) : userHoldStatusQueries(userId)
    const [pendingOrders, pendingMyshipOrders, heldResult] = tx
        ? await Promise.all([pending, myship, held])
        : await prisma.$transaction([pending, myship, held])
    return toUserHoldStatus(pendingOrders, pendingMyshipOrders, heldResult._sum.quantity)
}

// 釋放訂單保留的商品數量（取消、逾期）
async function releaseReservations(tx: Prisma.TransactionClient, items: { listingId: number | null, quantity: number }[]) {
    for (const item of items) {
        if (!item.listingId) continue
        await tx.listing.updateMany({
            where: { id: item.listingId, reserved: { gte: item.quantity } },
            data: { reserved: { decrement: item.quantity } },
        })
    }
}

export const mailOrderSelect = {
    ...orderSelect,
    items: { select: { title: true, unitPrice: true, quantity: true, listingId: true, addOnQuantity: true, addOnDiscount: true, addOnTitle: true } },
} as const

// 逾期的待付款訂單自動取消並釋放保留數量（條件同 isOrderExpired）：匯款訂單超過匯款期限、賣貨便訂單站長逾時沒提供賣場連結；已提供連結的賣貨便訂單不自動取消，由站長核對賣貨便後手動取消（不依賴排程，在讀取商品/訂單時順便處理）
// 這是順便做的清理，失敗一律只記錄錯誤，不讓呼叫它的下單、查看訂單、訂單動作跟著失敗
// throttle：公開商品 API 每次請求都會呼叫，同一個伺服器實例 1 分鐘內只查一次
let lastExpiryCheckAt = 0
export async function releaseExpiredOrders(options: { throttle?: boolean } = {}) {
    const now = new Date()
    if (options.throttle) {
        if (now.getTime() - lastExpiryCheckAt < 60_000) return 0
        lastExpiryCheckAt = now.getTime()
    }
    const { count, mails } = await cancelExpiredOrders(now)
    await mails
    return count
}

// 呼叫端之後還要寄自己的通知信時用：逾期通知信先開始寄，回傳寄送中的 promise 讓呼叫端跟自己的信一起等（兩批同時寄，最多只等一次 MAIL_WAIT_MS，不會先等逾期信再等自己的信）
//（包在物件裡回傳：async 函式直接回傳 promise 會被攤平、等到寄完才結束）
export async function releaseExpiredOrdersDeferMails(): Promise<{ mails: Promise<void> }> {
    const { mails } = await cancelExpiredOrders(new Date())
    return { mails }
}

async function cancelExpiredOrders(now: Date): Promise<{ count: number, mails: Promise<void> }> {
    const none = { count: 0, mails: Promise.resolve() }
    try {
        const expired = await prisma.order.findMany({
            where: {
                status: OrderStatus.待付款,
                expiresAt: { lte: now },
                OR: [{ paymentMethod: PaymentMethod.匯款 }, { paymentMethod: PaymentMethod.賣貨便, myshipUrl: null }],
            },
            select: mailOrderSelect,
            take: 20,
        })
        const cancelled: typeof expired = []
        for (const order of expired) {
            const myship = isMyshipShipping(order.shippingMethod)
            const cancelReason = myship ? '賣家未在期限內開立賣貨便賣場，系統自動取消' : '超過匯款期限未回報匯款，系統自動取消'
            //單筆失敗（例如交易逾時）只略過這筆，下次再處理，不影響其他逾期訂單
            const done = await prisma.$transaction(async (tx) => {
                //條件式更新：站長剛好在這時貼上賣場連結的話不取消
                const { count } = await tx.order.updateMany({
                    where: { id: order.id, status: OrderStatus.待付款, ...(myship ? { myshipUrl: null } : {}) },
                    data: { status: OrderStatus.已取消, cancelledAt: now, cancelReason },
                })
                if (!count) return false
                await releaseReservations(tx, order.items)
                await releaseCouponRedemption(tx, order.id, now)
                await releaseOrderCredit(tx, order.id)
                //匯款逾期未付款算買家放棄，附上的洞洞樂獎品作廢；賣貨便是站長沒開賣場，獎品退回等下一筆訂單
                await releaseOrderPokePrizes(tx, order.id, myship ? 'return' : 'forfeit')
                return true
            }, { timeout: 15000 }).catch((error) => {
                console.error('[order] 逾期訂單取消失敗', order.orderNo, error)
                return false
            })
            if (done) cancelled.push({ ...order, status: OrderStatus.已取消, cancelReason })
        }
        if (!cancelled.length) return none
        //讀取 API 不會觸發寫入後的快取清除，要自己清，前台才會看到釋放出來的數量
        await clearPublicCache().catch(error => console.error('[order] 逾期取消後清除公開快取失敗', error))
        //通知信一起寄、不逐筆等待（sendOrderMails 失敗只記錄）；賣貨便是站長沒開賣場造成的，站長也要收到通知
        const mails = Promise.all(cancelled.map(order => sendOrderMails(
            isMyshipShipping(order.shippingMethod) ? [OrderMailEvent.逾期取消, OrderMailEvent.站長訂單取消] : [OrderMailEvent.逾期取消],
            order as never,
        ))).then(() => undefined, error => console.error('[order] 逾期通知信寄送失敗', error))
        return { count: cancelled.length, mails }
    }
    catch (error) {
        console.error('[order] 處理逾期訂單失敗', error)
        return none
    }
}

function getOrderItemImage(listing: Parameters<typeof getListingImages>[0] & { model: { main_img: string | null } }): { image: string | null, imageType: OrderItemImageType | null } {
    const finish = getListingImages(listing)[0]
    if (finish) return { image: finish, imageType: 'finish' }
    if (listing.model.main_img) return { image: listing.model.main_img, imageType: 'main' }
    return { image: null, imageType: null }
}

// 建立訂單：檢查庫存、重新計算加購價、金額與優惠折抵（不採用前端傳來的價格），條件式加上保留數量；任一件不足整筆失敗
// 加購價依資料庫裡進行中的加購活動重算，同一筆訂單有活動商品才給加購價；明細存下加購件數、少收金額與活動名稱快照
// 有選優惠券時在同一個交易內鎖住該券檢查並記下使用紀錄：下單就算使用，確認入帳前取消會退回（releaseCouponRedemption），確認入帳後退款不退還
export async function createOrder(user: { id: string, email?: string | null }, input: CheckoutInput) {
    if (!user.email) throw createError({ statusCode: 400, message: '帳號沒有 Email，無法下單' })
    const { mails: expiryMails } = await releaseExpiredOrdersDeferMails()
    const created = await prisma.$transaction(async (tx) => {
        await lockPaymentAccountsShared(tx)
        const paymentMethod = getPaymentMethod(input.shippingMethod)
        const paymentInfo = await findActivePaymentInfo(tx)
        //同一位買家的下單排隊處理，平行送出也不會超過待付款筆數上限；商品列先上鎖，讀到的庫存與保留數在寫入前不會被改掉
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`shop-order:${user.id}`}))`
        await lockListings(tx, input.items.map(item => item.listingId))
        const hold = await getUserHoldStatus(user.id, tx)
        if (hold.pendingOrders >= MAX_PENDING_ORDERS) throw createError({ statusCode: 409, message: getPendingLimitMessage() })
        if (paymentMethod === PaymentMethod.賣貨便 && hold.pendingMyshipOrders >= MAX_PENDING_MYSHIP_ORDERS) {
            throw createError({ statusCode: 409, message: getMyshipPendingLimitMessage() })
        }
        const quantityError = getHeldQuantityLimitMessage(hold.heldQuantity, input.items.reduce((sum, item) => sum + item.quantity, 0))
        if (quantityError) throw createError({ statusCode: 409, message: quantityError })

        const listings = await tx.listing.findMany({
            where: { id: { in: input.items.map(item => item.listingId) } },
            include: {
                model: { select: { name_zh: true, display_name: true, main_img: true, userId: true, ...couponListingSelect.model.select } },
                purchaseInfo: { select: { id: true, status: true, amount: true, finishInfo: { select: { id: true, gallery: true } } } },
            },
        })
        const baseLines = input.items.map((item) => {
            const listing = listings.find(row => row.id === item.listingId)
            if (!listing || !isListingPurchasable(listing)) {
                throw createError({ statusCode: 409, message: `${listing ? `「${getListingTitle(listing as never)}」` : '有商品'}已售完或下架，請回購物車確認` })
            }
            const available = getListingAvailable(listing)
            if (item.quantity > available) throw createError({ statusCode: 409, message: `「${getListingTitle(listing as never)}」只剩 ${available} 件，請回購物車調整數量` })
            return { listing, quantity: item.quantity, unitPrice: listing.price, meetupOnly: listing.meetupOnly }
        })
        const now = new Date()
        //商店休假（全站或該商品的賣家）時不接受新訂單，以最新設定為準
        const vacations = await loadVacations(tx)
        for (const { listing } of baseLines) {
            const active = getActiveVacation(vacations.get(SITE_VACATION_SCOPE), findSellerVacation(vacations, listing.model.userId), now)
            if (active) throw createError({ statusCode: 409, message: getVacationOrderError(active, getListingTitle(listing as never)) })
        }
        const addOnPricing = calculateAddOnPricing(
            baseLines.map(({ listing, quantity }) => ({ listingId: listing.id, price: listing.price, quantity })),
            await loadAddOnOffers(tx, now),
            now,
        )
        const lines = baseLines.map((line, index) => ({ ...line, addOn: addOnPricing.lines[index], addOnDiscount: addOnPricing.lines[index].addOnDiscount }))
        //取貨方式以最新的後台設定為準：站長關閉的方式、或僅限面交的商品遇到面交暫停都不能下單
        const feeTable = await loadShippingFeeTable(tx)
        const enabledMethods = getEnabledShippingMethods(feeTable)
        const shippingMethodError = getShippingMethodError(lines, input.shippingMethod, enabledMethods)
        if (shippingMethodError) throw createError({ statusCode: 409, message: shippingMethodError })
        const allowedMethods = getAllowedShippingMethods(lines, enabledMethods)
        //匯款才需要收款帳號；賣貨便在賣貨便付款（能選賣貨便時才提示改選）
        if (paymentMethod === PaymentMethod.匯款 && !isPaymentInfoConfigured(paymentInfo)) {
            const hint = allowedMethods.includes(ShippingMethod.賣貨便) ? '，可改選 7-11 賣貨便' : '，請稍後再試或聯絡賣家'
            throw createError({ statusCode: 409, message: `賣家尚未設定收款帳號，暫時無法匯款下單${hint}` })
        }
        const { shippingFee } = calculateOrderAmounts(lines, input.shippingMethod, feeTable)
        const couponLines = lines.map(({ listing, quantity, addOnDiscount }) => toCouponLine(listing, quantity, addOnDiscount))
        const applied = input.coupon ? await applyCouponInOrder(tx, user.id, input.coupon, couponLines, shippingFee) : null
        //洞洞樂金錢加購：以最新設定檢查是否開放與每筆上限；購物金在交易裡重讀餘額（優惠門檻以折抵購物金前的金額判斷）
        let pokeBuyAmount = 0
        if (input.pokeBuyCount > 0) {
            const pokeSettings = await loadPokeSettings(tx)
            if (!pokeSettings.enabled || !pokeSettings.buyEnabled) throw createError({ statusCode: 409, message: '洞洞樂加購目前沒有開放，請回結帳頁重新確認' })
            if (input.pokeBuyCount > pokeSettings.buyMaxPerOrder) throw createError({ statusCode: 409, message: `洞洞樂加購一筆最多 ${pokeSettings.buyMaxPerOrder} 次，請回結帳頁重新選擇` })
            pokeBuyAmount = pokeSettings.buyPrice * input.pokeBuyCount
        }
        const credit = input.useCredit ? await getStoreCreditBalance(user.id, tx) : 0
        const amounts = calculateOrderAmounts(lines, input.shippingMethod, feeTable, applied?.discount ?? 0, { credit, pokeBuyAmount })
        if (amounts.total !== input.expectedTotal) {
            throw createError({ statusCode: 409, message: '商品價格、加購優惠、運費、優惠折抵、購物金或洞洞樂加購有變動，請回結帳頁重新確認金額' })
        }
        await lockUsedAddOnPromotions(tx, addOnPricing.lines.flatMap(line => line.parts.map(part => part.promotionId)))

        for (const { listing, quantity } of lines) {
            const { count } = await tx.listing.updateMany({
                where: {
                    id: listing.id,
                    status: ListingStatus.上架中,
                    quantity: listing.quantity,
                    reserved: listing.reserved,
                    purchaseInfo: { is: { amount: listing.purchaseInfo.amount, status: listing.purchaseInfo.status } },
                },
                data: { reserved: { increment: quantity } },
            })
            if (!count) throw createError({ statusCode: 409, message: `「${getListingTitle(listing as never)}」剛被其他人購買或修改，請回購物車確認` })
        }

        const order = await tx.order.create({
            data: {
                orderNo: formatOrderNo(now, new Uint8Array(randomBytes(8))),
                userId: user.id,
                status: OrderStatus.待付款,
                ...amounts,
                pokeBuyCount: pokeBuyAmount > 0 ? input.pokeBuyCount : 0,
                receiverName: input.receiverName,
                receiverPhone: input.receiverPhone,
                receiverEmail: user.email!,
                shippingMethod: input.shippingMethod,
                paymentMethod,
                cvsStoreId: input.cvsStoreId,
                cvsStoreName: input.cvsStoreName,
                meetupNote: input.meetupNote,
                note: input.note,
                couponId: applied?.coupon.id ?? null,
                couponTitle: applied?.coupon.title ?? null,
                //賣貨便：先給站長提供賣場連結的期限（逾時自動取消），貼上連結後改成付款期限
                expiresAt: paymentMethod === PaymentMethod.匯款 ? getPaymentDeadline(now) : getMyshipLinkDeadline(now),
                items: {
                    create: lines.map(({ listing, quantity, unitPrice, meetupOnly, addOn }, index) => ({
                        listingId: listing.id,
                        modelId: listing.modelId,
                        sourcePurchaseInfoId: listing.purchaseInfoId,
                        title: getListingTitle(listing as never),
                        unitPrice,
                        quantity,
                        meetupOnly,
                        discountShare: applied?.shares[index] ?? 0,
                        addOnQuantity: addOn.addOnQuantity,
                        addOnDiscount: addOn.addOnDiscount,
                        addOnTitle: addOn.parts.length ? [...new Set(addOn.parts.map(part => part.title))].join('、') : null,
                        addOnPromotionIds: [...new Set(addOn.parts.map(part => part.promotionId))],
                        ...getOrderItemImage(listing as never),
                    })),
                },
            },
            select: mailOrderSelect,
        })
        if (applied) await recordCouponRedemption(tx, applied.coupon.id, user.id, order.id, applied.discount)
        await spendOrderCredit(tx, user.id, order.id, amounts.creditUsed)
        //洞洞樂：等著寄的實體獎品附到這筆訂單一起寄出
        await attachPendingPokePrizes(tx, user.id, order.id, now)
        return order
    }, { timeout: 15000 }).catch(async (error) => {
        //下單失敗也要等逾期通知信寄完再回應：serverless 函式回應後可能立刻被凍結
        await expiryMails
        throw error
    })
    await Promise.all([expiryMails, sendOrderMails([OrderMailEvent.下單, OrderMailEvent.站長新訂單], created as never)])
    return created.orderNo
}

// 確認入帳：每件商品從購買紀錄記一筆本站賣出（賣價為下單單價扣掉加購少收的金額與分攤的優惠折抵），同時釋放保留數量；記下拆出的紀錄與原狀態供退款還原
async function confirmOrderPayment(tx: Prisma.TransactionClient, items: Prisma.OrderItemGetPayload<object>[], now: Date) {
    for (const item of items) {
        if (item.kitSlug) continue //數位套件在 dispatchOrderKits 派發，沒有購買紀錄
        const listing = item.listingId ? await tx.listing.findUnique({ where: { id: item.listingId }, include: { purchaseInfo: true } }) : null
        if (!listing || listing.purchaseInfoId !== item.sourcePurchaseInfoId) {
            throw createError({ statusCode: 409, message: `「${item.title}」的商品已被刪除或更換，無法確認入帳，請取消訂單` })
        }
        if (!canListPurchaseInfo(listing.purchaseInfo) || listing.purchaseInfo.amount < item.quantity || listing.reserved < item.quantity) {
            throw createError({ statusCode: 409, message: `「${item.title}」的購買紀錄件數或狀態已變更，請先確認庫存` })
        }
        const soldData = {
            status: ModelStatus.已賣出,
            sellingPrice: getDiscountedUnitPrice(item.unitPrice, item.quantity, item.discountShare + item.addOnDiscount),
            sellingCurrency: Currency.TW,
            sellingExchangeRate: null,
            sellingDate: now,
            sellingChannel: SellingChannel.本站,
            sellingChannelNote: null,
        }
        const result = await applyListingSale(tx, listing, item.quantity, soldData, item.quantity)
        await tx.orderItem.update({ where: { id: item.id }, data: result })
    }
}

// 退款：把確認入帳時改成已賣出的件數還原。
// 整筆賣出的 → 原紀錄改回原狀態；拆出的 → 原紀錄狀態沒變、追加金額與備註相同就併回原紀錄，否則（例如原紀錄之後也賣掉了）把拆出的那筆改回原狀態、留在可上架清單
// 併回綁定商品的購買紀錄時，商品數量加回確認入帳時扣掉的件數，已售完的改回上架中
async function refundOrderItems(tx: Prisma.TransactionClient, items: Prisma.OrderItemGetPayload<object>[]) {
    //賣出資料一律清掉（含賣出備註與手續費），退回的件數不再算已賣出
    const clearSelling = { sellingPrice: 0, sellingCurrency: Currency.TW, sellingExchangeRate: null, sellingDate: null, sellingChannel: null, sellingChannelNote: null, sellingNote: null, sellingFees: { deleteMany: {} } }
    for (const item of items) {
        if (!item.soldPurchaseInfoId || item.previousStatus === null || item.sourcePurchaseInfoId === null) continue
        const sold = await tx.purchaseInfo.findUnique({ where: { id: item.soldPurchaseInfoId }, include: purchaseInfoDetailsInclude })
        if (!sold) continue //已賣出的紀錄被站長刪掉，沒有東西可還原
        let backToListing = false
        if (sold.id === item.sourcePurchaseInfoId) {
            await tx.purchaseInfo.update({ where: { id: sold.id }, data: { ...clearSelling, status: item.previousStatus } })
            backToListing = true
        }
        else {
            const source = await tx.purchaseInfo.findUnique({ where: { id: item.sourcePurchaseInfoId }, include: purchaseInfoDetailsInclude })
            //追加金額或備註在拆出後被改得不一樣時不併回（併回會刪掉拆出的那筆），改成把拆出的那筆改回原狀態
            if (source && source.status === item.previousStatus && source.modelId === sold.modelId && canMergePurchaseInfos(source, sold)) {
                await tx.purchaseInfo.update({ where: { id: source.id }, data: { amount: { increment: sold.amount } } })
                await tx.purchaseInfo.delete({ where: { id: sold.id } })
                backToListing = true
            }
            else {
                await tx.purchaseInfo.update({ where: { id: sold.id }, data: { ...clearSelling, status: item.previousStatus } })
            }
        }
        if (!backToListing || !item.listingId) continue
        const listing = await tx.listing.findUnique({ where: { id: item.listingId } })
        if (!listing || listing.purchaseInfoId !== item.sourcePurchaseInfoId) continue
        await tx.listing.update({
            where: { id: listing.id },
            data: {
                quantity: { increment: item.listingQuantityDelta },
                ...(listing.status === ListingStatus.已售完 ? { status: ListingStatus.上架中 } : {}),
            },
        })
    }
}

// 各動作寄給誰
const ACTION_MAILS: Partial<Record<OrderAction, OrderMailEvent[]>> = {
    [OrderAction.回報匯款]: [OrderMailEvent.站長收到匯款回報],
    [OrderAction.買家取消]: [OrderMailEvent.已取消, OrderMailEvent.站長訂單取消],
    [OrderAction.確認收貨]: [OrderMailEvent.站長買家確認收貨],
    [OrderAction.回報補匯]: [OrderMailEvent.站長收到補匯回報],
    [OrderAction.確認入帳]: [OrderMailEvent.確認入帳],
    [OrderAction.出貨]: [OrderMailEvent.已出貨],
    [OrderAction.標記到店]: [OrderMailEvent.已到店],
    [OrderAction.站長取消]: [OrderMailEvent.已取消],
    [OrderAction.退款]: [OrderMailEvent.已退款],
    [OrderAction.追加運費]: [OrderMailEvent.追加運費],
    [OrderAction.約定面交]: [OrderMailEvent.約定面交],
    [OrderAction.提供賣場連結]: [OrderMailEvent.賣貨便連結],
}

function requireValid<T>(result: { data?: T, error?: string }): T {
    if (result.error !== undefined) throw createError({ statusCode: 400, message: result.error })
    return result.data as T
}

// 執行訂單動作：買家只能操作自己的訂單，站長動作由呼叫端先 requireOwner；狀態檢查用共用的 resolveOrderAction
export async function runOrderAction(orderNo: string, userId: string, actor: OrderActor, body: any) {
    const action = body?.action
    if (!isOrderAction(action) || ORDER_ACTION_RULES[action].actor !== actor) throw createError({ statusCode: 400, message: '不支援這個操作' })
    const { mails: expiryMails } = await releaseExpiredOrdersDeferMails()
    const now = new Date()

    let mailEvents: OrderMailEvent[] | undefined //依訂單現況改寄的通知（沒設定就用 ACTION_MAILS）
    let dispatched: Awaited<ReturnType<typeof dispatchOrderKits>> = [] //確認入帳時派發的數位套件
    let pokeChances = 0 //確認入帳時送的洞洞樂次數（寫進通知信）
    const updated = await prisma.$transaction(async (tx) => {
        const order = await tx.order.findUnique({ where: { orderNo }, include: { items: true } })
        if (!order || (actor === 'buyer' && order.userId !== userId)) throw createError({ statusCode: 404, message: '找不到這筆訂單' })
        const next = resolveOrderAction(order as never, action, actor)
        if (next.error !== undefined) throw createError({ statusCode: 409, message: next.error })

        const data: Prisma.OrderUpdateManyMutationInput = { status: next.data }
        switch (action) {
            case OrderAction.回報匯款: {
                const report = requireValid(parseTransferReport(body, now))
                Object.assign(data, { transferLast5: report.last5, transferAt: report.at })
                break
            }
            case OrderAction.回報補匯: {
                const report = requireValid(parseTransferReport(body, now))
                Object.assign(data, { extraTransferLast5: report.last5, extraTransferAt: report.at })
                break
            }
            case OrderAction.買家取消:
                Object.assign(data, { cancelledAt: now, cancelReason: '買家取消' })
                break
            case OrderAction.站長取消:
            case OrderAction.退款: {
                const reason = requireValid(cleanOrderText(body?.cancelReason, '原因', ORDER_TEXT_MAX_LENGTH, { multiline: true }))
                Object.assign(data, { cancelledAt: now, cancelReason: reason })
                break
            }
            case OrderAction.確認收貨:
            case OrderAction.面交完成:
            case OrderAction.標記完成:
                data.completedAt = now
                break
            case OrderAction.確認入帳:
                data.paidAt = now
                //數位套件訂單確認入帳就派發，訂單直接完成；改寄派發通知信（附封繪與拆禮物連結），不寄確認入帳信
                if (isDigitalOrder(order)) {
                    data.completedAt = now
                    mailEvents = []
                }
                break
            case OrderAction.出貨: {
                const trackingNo = requireValid(parseTrackingNo(body?.trackingNo, { optional: isMyshipShipping(order.shippingMethod) }))
                Object.assign(data, { trackingNo, shippedAt: now })
                break
            }
            case OrderAction.標記到店:
                data.arrivedAt = now
                break
            case OrderAction.提供賣場連結:
                //每次提供（含重新提供）都從現在重新計算付款期限
                Object.assign(data, { myshipUrl: requireValid(parseMyshipUrl(body?.myshipUrl)), expiresAt: getPaymentDeadline(now) })
                break
            case OrderAction.追加運費: {
                const fee = requireValid(parseExtraShippingFee(body?.extraShippingFee))
                const note = requireValid(cleanOrderText(body?.extraFeeNote, '追加原因', ORDER_TEXT_MAX_LENGTH, { required: true }))
                //還沒匯款：併入應付總額、匯款期限重新計算；已匯款：標記待補運費，補足前不能出貨
                Object.assign(data, { extraShippingFee: fee, extraFeeNote: note, total: order.total + fee })
                if (order.status === OrderStatus.待付款) data.expiresAt = getPaymentDeadline(now)
                else data.extraFeePaid = false
                break
            }
            case OrderAction.確認補匯:
                data.extraFeePaid = true
                break
            case OrderAction.約定面交: {
                const date = new Date(typeof body?.meetupDate === 'string' ? body.meetupDate : NaN)
                if (Number.isNaN(date.getTime())) throw createError({ statusCode: 400, message: '請選擇面交時間' })
                data.meetupDate = date
                data.meetupPlace = requireValid(cleanOrderText(body?.meetupPlace, '面交地點', MEETUP_PLACE_MAX_LENGTH, { required: true }))
                //已經約定過再改時，通知信改寄「已更新」
                if (order.meetupDate) mailEvents = [OrderMailEvent.面交已更新]
                break
            }
            case OrderAction.站長備註:
                data.adminNote = requireValid(cleanOrderText(body?.adminNote, '備註', ORDER_TEXT_MAX_LENGTH, { multiline: true }))
                break
        }

        //先用條件式更新鎖住訂單：同時送出的同一個動作只有一個會成功，另一個回 409 並整筆還原
        const { count } = await tx.order.updateMany({ where: { id: order.id, status: order.status, updatedAt: order.updatedAt }, data })
        if (!count) throw createError({ statusCode: 409, message: '訂單剛被更新過，請重新整理後再試' })

        //取消只會發生在確認入帳前（待付款、待確認入帳），商品保留、優惠券與折抵的購物金一起退回
        if (releasesReservation(action)) {
            await releaseReservations(tx, order.items)
            await releaseCouponRedemption(tx, order.id, now)
            await releaseOrderCredit(tx, order.id)
            //附上的洞洞樂獎品：買家自己取消就作廢（取消前已警告），站長取消退回等下一筆訂單
            await releaseOrderPokePrizes(tx, order.id, action === OrderAction.買家取消 ? 'forfeit' : 'return')
        }
        if (action === OrderAction.出貨 || action === OrderAction.面交完成 || action === OrderAction.標記完成) await shipOrderPokePrizes(tx, order.id, now)
        if (action === OrderAction.確認入帳) {
            await confirmOrderPayment(tx, order.items, now)
            dispatched = await dispatchOrderKits(tx, order, order.items)
            //洞洞樂：依商品金額送戳洞次數（功能開放且有設定滿額條件時）＋金錢加購的次數，加購金額轉成同額購物金
            pokeChances = await awardOrderPokeChances(tx, order)
            await awardOrderPokeBuyCredit(tx, order)
        }
        if (action === OrderAction.退款) {
            await refundOrderItems(tx, order.items)
            //收回這筆送的戳洞次數，已經用掉的扣成負數；還沒寄出的獎品退回等下一筆訂單
            await revokeOrderPokeChances(tx, order)
            await releaseOrderPokePrizes(tx, order.id, 'return')
            //加購的錢退回、送的購物金收回（可能變負數）；這筆折抵的購物金退回
            await revokeOrderPokeBuyCredit(tx, order.id)
            await releaseOrderCredit(tx, order.id)
        }

        return await tx.order.findUniqueOrThrow({ where: { id: order.id }, select: { ...adminOrderSelect } })
    }, KIT_STOCK_LOCK_TRANSACTION).catch(async (error) => {
        await expiryMails
        throw error
    })

    const mails = mailEvents ?? ACTION_MAILS[action] ?? []
    //站長取消時買家收到取消通知；買家自己取消時雙方都收到；跟逾期通知信同時寄
    await Promise.all([expiryMails, mails.length ? sendOrderMails(mails, updated as never, { pokeChances }) : undefined, sendKitDispatchMails(updated, dispatched)])
    //確認入帳後送「買就送」活動的數位套件（失敗只記錄，不影響訂單操作；退款不收回）
    if (action === OrderAction.確認入帳) await grantOrderCampaignKits(updated)
    return toAdminOrder(updated)
}

// 只回給下單者看的欄位
export function toBuyerOrder(order: AdminOrder): Order {
    const { userId: _userId, adminNote: _adminNote, items, ...rest } = order
    return {
        ...rest,
        items: items.map(({ sourcePurchaseInfoId: _s, soldPurchaseInfoId: _sold, alsoOnShopee: _shopee, ...item }) => item),
    }
}

export function parseOrderNoParam(event: H3Event): string {
    const orderNo = event.context.params?.orderNo
    if (!isValidOrderNo(orderNo)) throw createError({ statusCode: 404, message: '找不到這筆訂單' })
    return orderNo
}
