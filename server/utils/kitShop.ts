import { randomBytes } from 'node:crypto'
import type { H3Event } from 'h3'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/server/utils/prisma'
import { getCachedPublicData } from '@/server/utils/publicCache'
import { KIT_STOCK_LOCK_TRANSACTION, kitStockQueries, lockKitStock, toKitStock } from '@/server/utils/digitalKit'
import { getCoinBalance, trySpendCoins } from '@/server/utils/coin'
import { findGrantableAuthUsers } from '@/server/utils/memberAdmin'
import { findActivePaymentInfo, lockPaymentAccountsShared } from '@/server/utils/paymentAccount'
import { loadVacations } from '@/server/utils/shopVacation'
import { sendOrderMails, sendUserMails } from '@/server/utils/orderMail'
import { getMailBrand } from '@/server/utils/siteSetting'
import { getUserHoldStatus, mailOrderSelect, releaseExpiredOrdersDeferMails } from '@/server/utils/order'
import { findKit } from '@/server/kits'
import type { KitCoinRedeemResult, ShopKit } from '~/types/digitalKit'
import { OrderStatus, PaymentMethod } from '~/types/order'
import { OrderMailEvent } from '~/utils/orderMail'
import { DIGITAL_SHIPPING_METHOD, MAX_PENDING_ORDERS, formatOrderNo, getHeldQuantityLimitMessage, getPaymentDeadline, getPendingLimitMessage } from '~/utils/order'
import { isKitListedInShop, toShopKit, type KitCheckoutInput } from '~/utils/kitShop'
import { getKitBoxArtMailUrl } from '~/utils/digitalKit'
import { buildKitGiftMail } from '~/utils/digitalKitMail'
import { SITE_VACATION_SCOPE, getActiveVacation, getVacationOrderError } from '~/utils/shopVacation'
import { isPaymentInfoConfigured } from '~/utils/shopPaymentInfo'

// 數位套件販售的 server 端流程：只有本站賣，獨立結帳（只能匯款、沒有收件人與運費、不適用優惠券與加購），派發到下單者自己的帳號；規則見 docs/digital-kit.md「販售」
// 下單時佔住套件限量（kitReservedQuery 算進剩下的盒數），取消、逾期自動還回；站長確認入帳時派發並寄信通知

export const SHOP_KITS_CACHE_KEY = 'shop-kits'
const NOT_ON_SALE = '這盒套件目前沒有販售'

// 前台公開：現金上架中或有模幣兌換價的套件（售價、模幣兌換價、說明、是否售完），不帶剩下幾盒；走公開快取，訂單、數位套件管理、模幣兌換與節慶禮領走最後一盒時會清掉
export async function listShopKits(): Promise<ShopKit[]> {
    return await getCachedPublicData(SHOP_KITS_CACHE_KEY, loadShopKits)
}

async function loadShopKits(): Promise<ShopKit[]> {
    const settings = await prisma.digitalKitSetting.findMany({
        where: { OR: [{ onSale: true, price: { not: null } }, { coinPrice: { not: null } }] },
        select: { kitSlug: true, price: true, onSale: true, coinPrice: true, saleNote: true },
        orderBy: { kitSlug: 'asc' },
    })
    const rows = settings.filter(setting => isKitListedInShop(setting) && findKit(setting.kitSlug))
    if (!rows.length) return []
    const slugs = rows.map(row => row.kitSlug)
    const [limits, counts, reserved] = await prisma.$transaction([...kitStockQueries(slugs)])
    const stock = toKitStock(slugs, limits, counts, reserved)
    return rows.map(row => toShopKit(findKit(row.kitSlug)!, row, stock.get(row.kitSlug)?.remaining === 0))
}

export async function getShopKit(event: H3Event): Promise<ShopKit> {
    const slug = getRouterParam(event, 'slug')
    const kit = (await listShopKits()).find(item => item.slug === slug)
    if (!kit) throw createError({ statusCode: 404, message: NOT_ON_SALE })
    return kit
}

// 建立數位套件訂單：Email 要已驗證（派發與通知信都寄到登入帳號）；價格、上架、限量、休假、收款帳號都以資料庫最新狀態為準，不採用前端傳來的價格
// 同一位買家的下單排隊（跟實體訂單共用鎖與待付款筆數、件數上限），同一盒套件的送禮與下單也排隊，限量不會超賣
export async function createKitOrder(user: { id: string }, input: KitCheckoutInput): Promise<string> {
    const kit = findKit(input.kitSlug)
    if (!kit) throw createError({ statusCode: 404, message: NOT_ON_SALE })
    const [verified] = await findGrantableAuthUsers([user.id], [])
    if (!verified?.email) throw createError({ statusCode: 403, message: '請先完成 Email 驗證再購買數位套件' })
    const email = verified.email
    const profile = await prisma.profile.findFirst({ where: { userId: user.id }, select: { name: true } })

    const { mails: expiryMails } = await releaseExpiredOrdersDeferMails()
    const created = await prisma.$transaction(async (tx) => {
        await lockPaymentAccountsShared(tx)
        const paymentInfo = await findActivePaymentInfo(tx)
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`shop-order:${user.id}`}))`
        const hold = await getUserHoldStatus(user.id, tx)
        if (hold.pendingOrders >= MAX_PENDING_ORDERS) throw createError({ statusCode: 409, message: getPendingLimitMessage() })
        const quantityError = getHeldQuantityLimitMessage(hold.heldQuantity, input.quantity)
        if (quantityError) throw createError({ statusCode: 409, message: quantityError })

        const now = new Date()
        const active = getActiveVacation((await loadVacations(tx)).get(SITE_VACATION_SCOPE), null, now)
        if (active) throw createError({ statusCode: 409, message: getVacationOrderError(active, kit.title) })
        if (!isPaymentInfoConfigured(paymentInfo)) throw createError({ statusCode: 409, message: '賣家尚未設定收款帳號，暫時無法購買，請稍後再試或聯絡賣家' })

        const { remaining } = await lockKitStock(tx, kit.slug)
        const setting = await tx.digitalKitSetting.findUnique({ where: { kitSlug: kit.slug } })
        if (!setting?.onSale || setting.price === null) throw createError({ statusCode: 409, message: NOT_ON_SALE })
        if (remaining !== null && input.quantity > remaining) {
            throw createError({ statusCode: 409, message: remaining ? `這盒套件只剩 ${remaining} 份，請減少數量` : '這盒套件已經售完了' })
        }
        const total = setting.price * input.quantity
        if (total !== input.expectedTotal) throw createError({ statusCode: 409, message: '售價有變動，請重新確認金額後再下單' })

        return await tx.order.create({
            data: {
                orderNo: formatOrderNo(now, new Uint8Array(randomBytes(8))),
                userId: user.id,
                status: OrderStatus.待付款,
                itemsTotal: total,
                shippingFee: 0,
                total,
                receiverName: profile?.name ?? '',
                receiverPhone: '',
                receiverEmail: email,
                shippingMethod: DIGITAL_SHIPPING_METHOD,
                paymentMethod: PaymentMethod.匯款,
                note: input.note,
                noRefundAgreedAt: now,
                expiresAt: getPaymentDeadline(now),
                items: { create: [{ kitSlug: kit.slug, title: kit.title, unitPrice: setting.price, quantity: input.quantity }] },
            },
            select: mailOrderSelect,
        })
    }, KIT_STOCK_LOCK_TRANSACTION).catch(async (error) => {
        await expiryMails
        throw error
    })
    await Promise.all([expiryMails, sendOrderMails([OrderMailEvent.下單, OrderMailEvent.站長新訂單], created as never)])
    return created.orderNo
}

// 用模幣兌換一盒數位套件（全額兌換、兌換後不退回）：Email 要已驗證（派發與通知信都寄到登入帳號）；兌換價、限量、休假都以資料庫最新狀態為準
// 前端帶來的兌換價跟最新的不同就不兌換（避免站長剛改價時用戶以為是舊價）；扣模幣與派發在同一個交易、排在同一盒的送禮鎖裡，餘額不足或售完整筆不成立
export async function redeemKitWithCoins(user: { id: string }, slug: string, expectedCoinPrice: unknown): Promise<KitCoinRedeemResult> {
    const kit = findKit(slug)
    if (!kit) throw createError({ statusCode: 404, message: NOT_ON_SALE })
    const [verified] = await findGrantableAuthUsers([user.id], [])
    if (!verified?.email) throw createError({ statusCode: 403, message: '請先完成 Email 驗證再兌換數位套件' })
    const email = verified.email

    const result = await prisma.$transaction(async (tx) => {
        const { remaining } = await lockKitStock(tx, kit.slug)
        const setting = await tx.digitalKitSetting.findUnique({ where: { kitSlug: kit.slug }, select: { coinPrice: true } })
        const coinPrice = setting?.coinPrice ?? null
        if (coinPrice === null) throw createError({ statusCode: 409, message: '這盒套件目前不能用模幣兌換' })
        if (Number(expectedCoinPrice) !== coinPrice) throw createError({ statusCode: 409, message: '模幣兌換價有變動，請重新確認後再兌換' })
        const active = getActiveVacation((await loadVacations(tx)).get(SITE_VACATION_SCOPE), null, new Date())
        if (active) throw createError({ statusCode: 409, message: getVacationOrderError(active, kit.title) })
        if (remaining !== null && remaining < 1) throw createError({ statusCode: 409, message: '這盒套件已經兌換完了' })
        if (!await trySpendCoins(tx, user.id, coinPrice, 'kit-redeem', { kitSlug: kit.slug })) throw createError({ statusCode: 409, message: '模幣餘額不足' })
        const gift = await tx.digitalKitGift.create({ data: { kitSlug: kit.slug, userId: user.id, email, coinSpent: coinPrice }, select: { id: true } })
        return { giftId: gift.id, coinPrice, balance: await getCoinBalance(user.id, tx) }
    }, KIT_STOCK_LOCK_TRANSACTION)

    await sendKitRedeemMail(email, kit.slug)
    return { ...result, title: kit.title }
}

// 模幣兌換成功的通知信（附封繪、拆禮物連結），失敗只記錄
async function sendKitRedeemMail(email: string, kitSlug: string) {
    try {
        const { public: { siteUrl } } = useRuntimeConfig()
        await sendUserMails([email], buildKitGiftMail(findKit(kitSlug)?.title ?? kitSlug, '', {
            giftsUrl: `${siteUrl}/User/Gifts`, brand: await getMailBrand(), coinRedeemed: true, boxArtUrl: `${siteUrl}${getKitBoxArtMailUrl(kitSlug)}`,
        }))
    }
    catch (error) {
        console.error('[kitShop] 模幣兌換通知信寄送失敗', kitSlug, error)
    }
}

// 確認入帳時（在訂單動作的交易裡）派發數位套件到下單者帳號：每份一盒，記下來源訂單；名額在下單時已經佔住，這裡只排隊寫入、不再檢查限量
// 同一張訂單已經派發過就不再派發（重複確認入帳不會多送）；回傳派發的套件與份數，交易成功後由呼叫端寄信
export async function dispatchOrderKits(tx: Prisma.TransactionClient, order: { id: number, userId: string, receiverEmail: string }, items: { kitSlug: string | null, quantity: number }[]) {
    const dispatched: { kitSlug: string, count: number }[] = []
    for (const item of items) {
        if (!item.kitSlug) continue
        await lockKitStock(tx, item.kitSlug)
        const existing = await tx.digitalKitGift.count({ where: { orderId: order.id, kitSlug: item.kitSlug, campaignId: null } })
        if (existing) continue
        await tx.digitalKitGift.createMany({
            data: Array.from({ length: item.quantity }, () => ({ kitSlug: item.kitSlug!, userId: order.userId, email: order.receiverEmail, orderId: order.id })),
        })
        dispatched.push({ kitSlug: item.kitSlug, count: item.quantity })
    }
    return dispatched
}

// 派發後的通知信（附封繪、拆禮物連結）：寄到下單帳號的 Email，失敗只記錄
export async function sendKitDispatchMails(order: { orderNo: string, receiverEmail: string }, dispatched: { kitSlug: string, count: number }[]) {
    try {
        if (!dispatched.length) return
        const brand = await getMailBrand()
        const { public: { siteUrl } } = useRuntimeConfig()
        await Promise.all(dispatched.map(({ kitSlug, count }) => sendUserMails([order.receiverEmail], buildKitGiftMail(findKit(kitSlug)?.title ?? kitSlug, '', {
            giftsUrl: `${siteUrl}/User/Gifts`, brand, count, orderNo: order.orderNo, boxArtUrl: `${siteUrl}${getKitBoxArtMailUrl(kitSlug)}`,
        }))))
    }
    catch (error) {
        console.error('[kitShop] 派發通知信寄送失敗', order.orderNo, error)
    }
}
