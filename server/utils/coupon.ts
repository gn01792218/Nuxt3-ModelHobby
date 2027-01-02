import type { Coupon, Prisma } from '@prisma/client'
import { prisma } from '@/server/utils/prisma'
import { rethrowTransactionBusy } from '@/server/utils/modelOption'
import { addCoins } from '@/server/utils/coin'
import type { ShippingMethod } from '~/data/shop'
import {
    CouponDiscountType, CouponDistribution, type AdminCoupon, type CheckoutCoupon, type CouponInput, type CouponOption,
    type CouponQuoteResponse, type CouponRule, type MyCoupon, type MyCouponsResponse, type PublicPromotion,
} from '~/types/coupon'
import type { CartItem } from '~/types/order'
import {
    calculateCouponDiscount, describeCouponRule, getCouponLimitError, getCouponLineShares, getCouponSpendProgress, getPurchasableCouponLines, isCouponScopeAll,
    isCoinOnlyCoupon, normalizeCouponCode, toCouponSummary, type CouponLine,
} from '~/utils/coupon'
import { MODEL_OPTION_KINDS, MODEL_OPTION_LABELS, isReservedModelOption, type ModelOptionKind } from '~/utils/modelOption'
import { calculateOrderAmounts } from '~/utils/order'
import { findShippingFeeSetting, toShippingFeeTable } from '@/server/utils/shippingFee'
import { findActiveAddOnPromotions, toAddOnOffer } from '@/server/utils/addOn'
import { withAddOnDiscounts } from '~/utils/addOn'

// 優惠券的 server 端流程：試算、下單時套用（鎖住該券檢查次數）、我的優惠券、前台宣傳；站長管理用的在 couponAdmin.ts
// 規則與計算都在 utils/coupon.ts（前端共用），這裡只負責讀資料庫；流程見 docs/coupon.md

type CouponDbClient = Prisma.TransactionClient | typeof prisma

// 券能不能自動發給會員（節慶禮、洞洞樂）：要是會員專屬，且沒停用、沒過期、沒用完（還沒開始的可以，跟站長手動發券相同）
export function getCouponGrantIssue(coupon: Coupon | null | undefined): string | null {
    if (!coupon) return '優惠券已刪除'
    if (coupon.distribution !== CouponDistribution.會員專屬) return '不是「指定會員專屬」的優惠券'
    return getCouponLimitError({ ...coupon, startsAt: null, perUserLimit: null }, 0)
}

export function toCouponRule(coupon: Coupon): CouponRule {
    return {
        discountType: coupon.discountType as CouponDiscountType,
        discountValue: coupon.discountValue,
        maxDiscount: coupon.maxDiscount,
        minSpend: coupon.minSpend,
        coinBonus: coupon.coinBonus,
        scope: {
            listingIds: coupon.scopeListingIds,
            brands: coupon.scopeBrands,
            types: coupon.scopeTypes,
            scales: coupon.scopeScales,
            themes: coupon.scopeThemes,
            statuses: coupon.scopeStatuses,
        },
    }
}

function toSummarySource(coupon: Coupon) {
    return { ...coupon, ...toCouponRule(coupon), distribution: coupon.distribution as CouponDistribution }
}

// 計算折扣用的商品明細需要的商品欄位（訂單建立時 createOrder 也用這組欄位查詢），對應 utils/coupon.ts 的 CouponListingRow
export const couponListingSelect = {
    model: { select: { brand: true, type: true, scale: true, theme: true } },
    purchaseInfo: { select: { status: true, amount: true } },
} as const

// 目前可能用得到的券：啟用中、在期間內，且是自動套用、發給這位會員的專屬券，或買家輸入的優惠碼；只送模幣的券不在結帳使用
function candidateWhere(userId: string, code: string | null, now: Date): Prisma.CouponWhereInput {
    return {
        isActive: true,
        discountType: { not: CouponDiscountType.只送模幣 },
        AND: [
            { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
            { OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
            {
                OR: [
                    { distribution: CouponDistribution.自動套用 },
                    { distribution: CouponDistribution.會員專屬, grants: { some: { userId } } },
                    ...(code ? [{ distribution: CouponDistribution.優惠碼, code }] : []),
                ],
            },
        ],
    }
}

async function countUserRedemptions(client: CouponDbClient, userId: string, couponIds: number[]) {
    if (!couponIds.length) return new Map<number, number>()
    const groups = await client.couponRedemption.groupBy({ by: ['couponId'], where: { userId, couponId: { in: couponIds }, releasedAt: null }, _count: { _all: true } })
    return new Map(groups.map(group => [group.couponId, group._count._all]))
}

const INVALID_CODE_MESSAGE = '這個優惠碼無效或已過期'

// 結帳試算：依目前購物車與取貨方式列出可用的券（折抵多到少）與不能用的原因；價格一律以資料庫為準
export async function quoteCoupons(userId: string, items: CartItem[], shippingMethod: ShippingMethod, rawCode: unknown): Promise<CouponQuoteResponse> {
    const now = new Date()
    const enteredCode = typeof rawCode === 'string' && rawCode.trim() ? rawCode : null
    const code = enteredCode ? normalizeCouponCode(enteredCode) : null
    const [listings, coupons, feeSetting, addOnRows] = await prisma.$transaction([
        prisma.listing.findMany({ where: { id: { in: items.map(item => item.listingId) } }, include: { ...couponListingSelect } }),
        prisma.coupon.findMany({ where: candidateWhere(userId, code, now), orderBy: { id: 'asc' } }),
        findShippingFeeSetting(),
        findActiveAddOnPromotions(prisma, now),
    ])
    //加購價跟下單一樣依資料庫重算，最低消費與折扣都以加購後的金額計算
    const lines = withAddOnDiscounts(getPurchasableCouponLines(items, listings), addOnRows.map(toAddOnOffer), now)
    const { shippingFee } = calculateOrderAmounts(lines, shippingMethod, toShippingFeeTable(feeSetting))
    const used = await countUserRedemptions(prisma, userId, coupons.map(coupon => coupon.id))

    const options: CouponOption[] = []
    const unavailable: CouponQuoteResponse['unavailable'] = []
    let codeError: string | null = enteredCode && !code ? '優惠碼格式不正確' : null
    for (const coupon of coupons) {
        const result = evaluateCoupon(coupon, lines, shippingFee, used.get(coupon.id) ?? 0, now)
        const isEntered = coupon.distribution === CouponDistribution.優惠碼
        if (result.error !== undefined) {
            //不宣傳的優惠碼不能用時，跟查不到同一句、也不列出券名，不透露代碼存在；前台宣傳中的代碼本來就公開，照常說明原因
            if (isEntered && !coupon.promote) {
                codeError = INVALID_CODE_MESSAGE
                continue
            }
            //只差最低消費時帶上差多少與折扣內容，結帳頁、購物車顯示湊單進度
            const rule = toCouponRule(coupon)
            const progress = getCouponLimitError(coupon, used.get(coupon.id) ?? 0, now) ? null : getCouponSpendProgress(rule, lines)
            unavailable.push(progress ? { title: coupon.title, reason: result.error, ruleText: describeCouponRule(rule), progress } : { title: coupon.title, reason: result.error })
            if (isEntered) codeError = result.error
            continue
        }
        const shares = getCouponLineShares(toCouponRule(coupon), lines, result.data.discount)
        options.push({ ...toCouponSummary(toSummarySource(coupon)), code: isEntered ? coupon.code : null, discount: result.data.discount, shares: lines.map((line, index) => ({ listingId: line.listingId, share: shares[index] })) })
    }
    if (code && !coupons.some(coupon => coupon.distribution === CouponDistribution.優惠碼)) {
        //只送模幣的優惠碼不在結帳用，跟查不到一樣回覆（要到優惠券與模幣頁領取）
        //查不到、已停用或不在期間內一律同一句，不透露代碼是否存在
        codeError = INVALID_CODE_MESSAGE
    }
    options.sort((a, b) => b.discount - a.discount || a.id - b.id)
    return { options, unavailable, codeError }
}

function evaluateCoupon(coupon: Coupon, lines: CouponLine[], shippingFee: number, userUsed: number, now: Date) {
    const limitError = getCouponLimitError(coupon, userUsed, now)
    if (limitError) return { error: limitError } as const
    return calculateCouponDiscount(toCouponRule(coupon), lines, shippingFee)
}

// 鎖住優惠券的資料列（交易結束才放開）：下單、刪除、改發放方式、發放、收回都先取這把鎖再檢查，避免檢查後才被其他交易改掉
export async function lockCoupon(tx: Prisma.TransactionClient, couponId: number) {
    await tx.$queryRaw`SELECT "id" FROM "Coupon" WHERE "id" = ${couponId} FOR UPDATE`
}

// 下單時套用優惠券：鎖住該券的資料列再檢查（同時下單也不會超過次數上限），回傳折抵金額與各列分攤；不能用時回 409 讓買家回結帳頁重新選擇
// 要在建立訂單的交易內呼叫；優惠碼類型要帶相符的代碼、會員專屬要有發給這位會員，避免直接帶 id 使用別人的券
export async function applyCouponInOrder(tx: Prisma.TransactionClient, userId: string, input: CheckoutCoupon, lines: CouponLine[], shippingFee: number) {
    const invalid = (message: string) => createError({ statusCode: 409, message: `${message}，請回結帳頁重新選擇優惠` })
    await lockCoupon(tx, input.id)
    const coupon = await tx.coupon.findUnique({ where: { id: input.id } })
    if (!coupon) throw invalid('這張優惠券已失效')
    if (coupon.distribution === CouponDistribution.優惠碼 && (!input.code || normalizeCouponCode(input.code) !== coupon.code)) throw invalid('這張優惠券已失效')
    if (coupon.distribution === CouponDistribution.會員專屬) {
        const grant = await tx.couponGrant.findUnique({ where: { couponId_userId: { couponId: coupon.id, userId } }, select: { id: true } })
        if (!grant) throw invalid('這張優惠券已失效')
    }
    const userUsed = await tx.couponRedemption.count({ where: { couponId: coupon.id, userId, releasedAt: null } })
    const result = evaluateCoupon(coupon, lines, shippingFee, userUsed, new Date())
    //不宣傳的優惠碼跟試算一樣不透露具體原因
    if (result.error !== undefined) throw invalid(coupon.distribution === CouponDistribution.優惠碼 && !coupon.promote ? '這張優惠券已失效' : result.error)
    const rule = toCouponRule(coupon)
    return { coupon, discount: result.data.discount, shares: getCouponLineShares(rule, lines, result.data.discount) }
}

// 訂單建立後記下使用紀錄並累加次數（同一個交易內，次數已在 applyCouponInOrder 鎖住檢查）
export async function recordCouponRedemption(tx: Prisma.TransactionClient, couponId: number, userId: string, orderId: number, discount: number) {
    await tx.couponRedemption.create({ data: { couponId, userId, orderId, discount } })
    await tx.coupon.update({ where: { id: couponId }, data: { usedCount: { increment: 1 } } })
}

// 訂單在確認入帳前取消（買家、站長、逾期）時退回優惠券：使用紀錄標上退回時間（保留給站長對帳）、使用次數減一，買家可再用、限量名額也還回去
// 要在取消訂單的交易內、釋放商品保留之後呼叫（跟下單一樣先鎖商品再鎖券，避免互鎖）；已退回或沒用券的訂單不做事
export async function releaseCouponRedemption(tx: Prisma.TransactionClient, orderId: number, now: Date) {
    const redemption = await tx.couponRedemption.findUnique({ where: { orderId }, select: { id: true, couponId: true, releasedAt: true } })
    if (!redemption || redemption.releasedAt) return
    await lockCoupon(tx, redemption.couponId)
    const { count } = await tx.couponRedemption.updateMany({ where: { id: redemption.id, releasedAt: null }, data: { releasedAt: now } })
    if (count) await tx.coupon.updateMany({ where: { id: redemption.couponId, usedCount: { gt: 0 } }, data: { usedCount: { decrement: 1 } } })
}

// 只送模幣的會員專屬券發給會員時（站長發券、節慶禮、洞洞樂）直接入帳：跟發券同一個交易、呼叫前要先 lockCoupon，users 是這次新拿到券的會員
// 每人記一筆沒有訂單的使用紀錄（帶當下 Email）並累加使用次數；總數上限以「已用＋這次人數」檢查，超過整批擋下；不是只送模幣的券不做事
export async function settleCoinCouponGrants(tx: Prisma.TransactionClient, coupon: Coupon, users: { id: string, email: string }[]) {
    if (!isCoinOnlyCoupon(coupon) || !users.length) return
    if (coupon.totalLimit !== null && coupon.usedCount + users.length > coupon.totalLimit) {
        throw createError({ statusCode: 409, message: `這張優惠券只剩 ${Math.max(coupon.totalLimit - coupon.usedCount, 0)} 份，不夠發給這次的 ${users.length} 位會員` })
    }
    await tx.couponRedemption.createMany({ data: users.map(user => ({ couponId: coupon.id, userId: user.id, email: user.email, discount: 0 })) })
    await tx.coupon.update({ where: { id: coupon.id }, data: { usedCount: { increment: users.length } } })
    for (const user of users) await addCoins(tx, user.id, coupon.coinBonus, 'coupon-redeem', { couponId: coupon.id })
}

// 會員輸入只送模幣的優惠碼領取：鎖住券再檢查（同時領取不會超過總數，每人限領一次），記一筆沒有訂單的使用紀錄並入帳；回傳入帳枚數
// 查不到、不是只送模幣、停用、不在期間內一律回同一句，不透露代碼是否存在；user 的 Email 要是已驗證的（呼叫端查好）
export async function redeemCoinCode(user: { id: string, email: string }, rawCode: unknown): Promise<number> {
    const invalid = () => createError({ statusCode: 400, message: '這個優惠碼無效或已過期' })
    const code = normalizeCouponCode(rawCode)
    if (!code) throw invalid()
    const found = await prisma.coupon.findUnique({ where: { code }, select: { id: true } })
    if (!found) throw invalid()
    return await prisma.$transaction(async (tx) => {
        await lockCoupon(tx, found.id)
        const coupon = await tx.coupon.findUnique({ where: { id: found.id } })
        if (!coupon || !isCoinOnlyCoupon(coupon) || coupon.distribution !== CouponDistribution.優惠碼 || coupon.code !== code) throw invalid()
        const userUsed = await tx.couponRedemption.count({ where: { couponId: coupon.id, userId: user.id, releasedAt: null } })
        if (getCouponLimitError(coupon, userUsed)) {
            //已領過、已領完只在代碼本來就能用時說明（停用、不在期間內仍回同一句）
            const otherwiseUsable = !getCouponLimitError({ ...coupon, totalLimit: null, perUserLimit: null }, 0)
            if (otherwiseUsable && coupon.perUserLimit !== null && userUsed >= coupon.perUserLimit) throw createError({ statusCode: 409, message: '你已經領過這個優惠碼的模幣了' })
            //不宣傳的代碼是站長私下給的，領完時回同一句，不讓猜碼的人確認代碼存在
            if (otherwiseUsable && coupon.promote && coupon.totalLimit !== null && coupon.usedCount >= coupon.totalLimit) throw createError({ statusCode: 409, message: '這個優惠碼的模幣已經領完了' })
            throw invalid()
        }
        await tx.couponRedemption.create({ data: { couponId: coupon.id, userId: user.id, email: user.email, discount: 0 } })
        await tx.coupon.update({ where: { id: coupon.id }, data: { usedCount: { increment: 1 } } })
        await addCoins(tx, user.id, coupon.coinBonus, 'coupon-redeem', { couponId: coupon.id })
        return coupon.coinBonus
    }).catch(rethrowTransactionBusy)
}

// 我的優惠券：發給這位會員的專屬券，加上全站優惠（跟前台宣傳同一批：宣傳中、已開始、未結束、未發完的公開優惠碼與自動套用活動），都帶這位會員自己的可用狀態
// 不宣傳的優惠碼是站長私下給的代碼，不列出；不含站長名稱與發放名單；三個查詢彼此不相依，同一個 $transaction 送出
// 分成查詢（myCouponsQueries）與組回應（toMyCouponsResponse）兩段，會員摘要（server/api/me/summary.get.ts）把查詢併進自己的 $transaction 算可用張數
export async function getMyCoupons(userId: string): Promise<MyCouponsResponse> {
    const now = new Date()
    const [grants, sitewideCoupons, redemptions] = await prisma.$transaction([...myCouponsQueries(userId, now)])
    return toMyCouponsResponse(grants, sitewideCoupons, redemptions, now)
}

export function myCouponsQueries(userId: string, now: Date) {
    return [
        prisma.couponGrant.findMany({ where: { userId }, include: { coupon: true }, orderBy: { createdAt: 'desc' } }),
        prisma.coupon.findMany({
            where: {
                isActive: true,
                promote: true,
                distribution: { in: [CouponDistribution.優惠碼, CouponDistribution.自動套用] },
                AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }, { OR: [{ endsAt: null }, { endsAt: { gt: now } }] }],
            },
            orderBy: { id: 'desc' },
        }),
        prisma.couponRedemption.findMany({ where: { userId, releasedAt: null }, select: { couponId: true } }),
    ] as const
}

// 從 myCouponsQueries 的結果組出我的優惠券（now 要跟查詢用的同一個時間）：可用的排前面，全站優惠排除已發完的
export function toMyCouponsResponse(grants: readonly { coupon: Coupon }[], sitewideCoupons: readonly Coupon[], redemptions: readonly { couponId: number }[], now: Date): MyCouponsResponse {
    const used = new Map<number, number>()
    for (const { couponId } of redemptions) used.set(couponId, (used.get(couponId) ?? 0) + 1)
    const toMyCoupon = (coupon: Coupon): MyCoupon => {
        const userUsed = used.get(coupon.id) ?? 0
        const error = getCouponLimitError(coupon, userUsed, now)
        return {
            ...toCouponSummary(toSummarySource(coupon)),
            code: coupon.distribution === CouponDistribution.優惠碼 ? coupon.code : null,
            usable: !error,
            statusText: error ? getMyCouponStatusText(coupon, userUsed, now) : '可使用',
            remainingUses: coupon.perUserLimit === null ? null : Math.max(coupon.perUserLimit - userUsed, 0),
        }
    }
    const usableFirst = (a: MyCoupon, b: MyCoupon) => Number(b.usable) - Number(a.usable)
    return {
        member: grants.map(({ coupon }) => toMyCoupon(coupon)).sort(usableFirst),
        sitewide: sitewideCoupons
            .filter(coupon => coupon.totalLimit === null || coupon.usedCount < coupon.totalLimit)
            .map(toMyCoupon)
            .sort(usableFirst),
    }
}

function getMyCouponStatusText(coupon: Coupon, userUsed: number, now: Date): string {
    if (coupon.perUserLimit !== null && userUsed >= coupon.perUserLimit) return isCoinOnlyCoupon(coupon) ? '已領取' : '已使用'
    if (coupon.endsAt && coupon.endsAt.getTime() <= now.getTime()) return '已過期'
    if (coupon.startsAt && coupon.startsAt.getTime() > now.getTime()) return '尚未開始'
    if (coupon.totalLimit !== null && coupon.usedCount >= coupon.totalLimit) return '已發放完畢'
    return '已停用'
}

// 前台宣傳：要宣傳的公開優惠碼與自動套用活動（已開始、未結束、未用完）；走公開快取，回應前再依目前時間過濾
// 快取裡保留尚未開始的活動，開始時間一到就顯示；還沒開始的不顯示，避免買家提前輸入代碼只得到「無效或已過期」
export async function getPublicPromotions(): Promise<PublicPromotion[]> {
    const cached = await getCachedPublicData('promotions', loadPromotions)
    const now = Date.now()
    return cached.filter(promotion =>
        (!promotion.startsAt || new Date(promotion.startsAt).getTime() <= now)
        && (!promotion.endsAt || new Date(promotion.endsAt).getTime() > now))
}

async function loadPromotions(): Promise<PublicPromotion[]> {
    const now = new Date()
    const coupons = await prisma.coupon.findMany({
        where: {
            isActive: true,
            promote: true,
            distribution: { in: [CouponDistribution.優惠碼, CouponDistribution.自動套用] },
            discountType: { not: CouponDiscountType.只送模幣 }, //只送模幣的代碼不在結帳用，商店與購物車不宣傳（優惠券與模幣頁照列）
            OR: [{ endsAt: null }, { endsAt: { gt: now } }],
        },
        orderBy: { id: 'desc' },
    })
    return coupons
        .filter(coupon => coupon.totalLimit === null || coupon.usedCount < coupon.totalLimit)
        .map((coupon) => {
            const rule = toCouponRule(coupon)
            return { ...toCouponSummary(toSummarySource(coupon)), code: coupon.distribution === CouponDistribution.優惠碼 ? coupon.code : null, minSpend: rule.minSpend, scopeAll: isCouponScopeAll(rule.scope) }
        })
}

// 站長後台的優惠券欄位轉換
export function toAdminCoupon(coupon: Coupon & { _count?: { grants: number } }): AdminCoupon {
    return {
        id: coupon.id,
        name: coupon.name,
        title: coupon.title,
        description: coupon.description,
        distribution: coupon.distribution as CouponDistribution,
        code: coupon.code,
        ...toCouponRule(coupon),
        startsAt: coupon.startsAt?.toISOString() ?? null,
        endsAt: coupon.endsAt?.toISOString() ?? null,
        totalLimit: coupon.totalLimit,
        perUserLimit: coupon.perUserLimit,
        promote: coupon.promote,
        isActive: coupon.isActive,
        usedCount: coupon.usedCount,
        grantCount: coupon._count?.grants ?? 0,
        createdAt: coupon.createdAt.toISOString(),
    }
}

// 站長新增/編輯時的資料庫欄位
export function toCouponData(input: CouponInput) {
    return {
        name: input.name,
        title: input.title,
        description: input.description,
        distribution: input.distribution,
        code: input.code,
        discountType: input.discountType,
        discountValue: input.discountValue,
        maxDiscount: input.maxDiscount,
        minSpend: input.minSpend,
        coinBonus: input.coinBonus,
        startsAt: input.startsAt ? new Date(input.startsAt) : null,
        endsAt: input.endsAt ? new Date(input.endsAt) : null,
        totalLimit: input.totalLimit,
        perUserLimit: input.perUserLimit,
        scopeListingIds: input.scope.listingIds,
        scopeBrands: input.scope.brands,
        scopeTypes: input.scope.types,
        scopeScales: input.scope.scales,
        scopeThemes: input.scope.themes,
        scopeStatuses: input.scope.statuses,
        promote: input.promote,
        isActive: input.isActive,
    }
}

// 適用範圍新加入的品牌、比例、題材要在選項清單裡（或是系統保留選項），新加入的指定商品要存在
// 編輯時傳入鎖住後重新讀取的券：原本就在範圍裡的值不再檢查，商品被刪除或選項被刪除後仍能儲存（例如停用）；失效的值由編輯視窗標示讓站長取消
// 要在寫入券的同一個交易裡、取得選項共用鎖（lockModelOptions 的 shared）之後呼叫，選項改名（取得獨占鎖再同步券的範圍）才不會跟寫入交錯
export async function requireValidCouponScope(tx: Prisma.TransactionClient, input: CouponInput, current?: Coupon | null) {
    const fields: Record<ModelOptionKind, { next: string[], prev: string[] }> = {
        brand: { next: input.scope.brands, prev: current?.scopeBrands ?? [] },
        scale: { next: input.scope.scales, prev: current?.scopeScales ?? [] },
        theme: { next: input.scope.themes, prev: current?.scopeThemes ?? [] },
    }
    const pending = MODEL_OPTION_KINDS.flatMap(kind => fields[kind].next
        .filter(name => !fields[kind].prev.includes(name) && !isReservedModelOption(kind, name))
        .map(name => ({ kind, name })))
    const addedListingIds = input.scope.listingIds.filter(id => !current?.scopeListingIds.includes(id))
    const options = pending.length ? await tx.modelOption.findMany({ where: { OR: pending }, select: { kind: true, name: true } }) : []
    const listingCount = addedListingIds.length ? await tx.listing.count({ where: { id: { in: addedListingIds } } }) : 0
    const missing = pending.find(item => !options.some(option => option.kind === item.kind && option.name === item.name))
    if (missing) throw createError({ statusCode: 400, message: `${MODEL_OPTION_LABELS[missing.kind]}「${missing.name}」已不在選項清單中，請重新選擇` })
    if (listingCount !== addedListingIds.length) throw createError({ statusCode: 400, message: '有指定商品已被刪除，請重新選擇' })
}

// 選項改名時，優惠券適用範圍裡的舊名稱一併改成新名稱（要在改名的交易內呼叫）
// 刪除選項或商品時不自動移除：範圍清空會變成全店適用，改由編輯視窗標示失效的值讓站長決定
export async function renameCouponScopeOption(tx: Prisma.TransactionClient, kind: ModelOptionKind, oldName: string, newName: string) {
    switch (kind) {
        case 'brand':
            await tx.$executeRaw`UPDATE "Coupon" SET "scopeBrands" = array_replace("scopeBrands", ${oldName}, ${newName}) WHERE ${oldName} = ANY("scopeBrands")`
            break
        case 'scale':
            await tx.$executeRaw`UPDATE "Coupon" SET "scopeScales" = array_replace("scopeScales", ${oldName}, ${newName}) WHERE ${oldName} = ANY("scopeScales")`
            break
        case 'theme':
            await tx.$executeRaw`UPDATE "Coupon" SET "scopeThemes" = array_replace("scopeThemes", ${oldName}, ${newName}) WHERE ${oldName} = ANY("scopeThemes")`
            break
    }
}

// 同一個優惠碼已被使用（unique 衝突）時回 409，等不到選項鎖（P2028）回 503，其他錯誤照常拋出
export function rethrowDuplicateCode(error: unknown, code: string | null): never {
    if ((error as { code?: string })?.code === 'P2002') throw createError({ statusCode: 409, message: `優惠碼「${code}」已經有其他優惠券在用` })
    rethrowTransactionBusy(error)
}
