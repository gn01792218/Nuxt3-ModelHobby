import type { H3Event } from 'h3'
import type { Coupon, FestivalGift } from '@prisma/client'
import { prisma } from '@/server/utils/prisma'
import { getCachedPublicData, clearPublicCacheKeys } from '@/server/utils/publicCache'
import { accountNameQuery, findGrantableAuthUsers } from '@/server/utils/memberAdmin'
import { getCouponGrantIssue, lockCoupon, settleCoinCouponGrants, toCouponRule } from '@/server/utils/coupon'
import { KIT_STOCK_LOCK_TRANSACTION, kitStockQueries, lockKitStock, toKitStock, type KitStock } from '@/server/utils/digitalKit'
import { findKit, listKits } from '@/server/kits'
import { SHOP_KITS_CACHE_KEY } from '@/server/utils/kitShop'
import { CouponDistribution } from '~/types/coupon'
import type {
    AdminFestivalGift, AdminFestivalGiftClaim, FestivalGiftBanner, FestivalGiftClaimResult, FestivalGiftDetail, FestivalGiftInput,
    FestivalGiftMode, FestivalGiftOption, FestivalGiftOptionKey, MyFestivalGiftNotice, MyFestivalGiftStatus,
} from '~/types/festivalGift'
import { toCouponSummary } from '~/utils/coupon'
import { toKitSummary } from '~/utils/digitalKit'
import { FESTIVAL_COIN_COUPON_LATE_ERROR, buildMyFestivalGiftNotice, getFestivalCouponSetupIssue, getFestivalGiftPhase, isFestivalGiftActive, isFestivalGiftSlug, listFestivalGiftOptionKeys, pickFestivalGiftClaim, toCouponOptionKey, toFestivalCouponReason, toKitOptionKey } from '~/utils/festivalGift'
import { getAccountName } from '~/utils/member'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 節慶禮的 server 端流程：站長管理（呼叫端第一行要先 requireOwner）、前台橫幅與領取頁、會員領取；規則見 docs/festival-gift.md
// 會員 Email 只回給站長；公開 API 只回活動名稱、說明、期間與選項（套件摘要、券給會員看的摘要），不回剩下幾盒、券的已用次數

const NOT_FOUND = '找不到這個活動，可能已結束或被刪除'
export const FESTIVAL_GIFTS_CACHE_KEY = 'festival-gifts'

function toSummary(coupon: Coupon) {
    return toCouponSummary({ ...coupon, ...toCouponRule(coupon), distribution: coupon.distribution as CouponDistribution })
}


function kitIssue(slug: string, stock: Map<string, KitStock>): string | null {
    if (!findKit(slug)) return '套件已下架'
    return stock.get(slug)?.remaining === 0 ? '套件已送完' : null
}

// 活動裡目前還能領的選項（套件沒下架、沒送完；券可以發）；會員自己已經有的券由呼叫端再排除
function listClaimableOptions(gift: Pick<FestivalGift, 'kitSlugs' | 'couponIds'>, stock: Map<string, KitStock>, couponById: Map<number, Coupon>) {
    return {
        kitSlugs: gift.kitSlugs.filter(slug => !kitIssue(slug, stock)),
        couponIds: gift.couponIds.filter(id => !getCouponGrantIssue(couponById.get(id))),
    }
}

// ---------- 站長 ----------

export async function requireFestivalGift(event: H3Event): Promise<FestivalGift> {
    const id = parsePositiveInt(getRouterParam(event, 'id'))
    const row = id ? await prisma.festivalGift.findUnique({ where: { id } }) : null
    if (!row) throw createError({ statusCode: 404, message: NOT_FOUND })
    return row
}

// 新加入的套件要存在、券要是可以發的會員專屬券（只送模幣的券開始日不晚於活動開始日也可以，見 getFestivalCouponSetupIssue）；
// 原本就在活動裡的不再檢查（套件送完、券過期後仍能編輯、停用活動），只檢查活動開始日改得比只送模幣的券還早
export async function requireValidFestivalGift(input: FestivalGiftInput, current?: FestivalGift) {
    const addedKits = input.kitSlugs.filter(slug => !current?.kitSlugs.includes(slug))
    const missingKit = addedKits.find(slug => !findKit(slug))
    if (missingKit) throw createError({ statusCode: 400, message: `找不到套件「${missingKit}」` })
    if (!input.couponIds.length) return
    const coupons = await prisma.coupon.findMany({ where: { id: { in: input.couponIds } } })
    for (const id of input.couponIds) {
        const coupon = coupons.find(item => item.id === id)
        const issue = getFestivalCouponSetupIssue(getCouponGrantIssue(coupon), coupon?.startsAt ?? null, input.startsAt)
        const added = !current?.couponIds.includes(id)
        if (issue && (added || issue === FESTIVAL_COIN_COUPON_LATE_ERROR)) throw createError({ statusCode: 400, message: `優惠券 #${id}${coupon ? `「${coupon.name}」` : ''}不能加入：${issue}` })
    }
}

export function toFestivalGiftData(input: FestivalGiftInput) {
    return { ...input, startsAt: new Date(input.startsAt), endsAt: new Date(input.endsAt) }
}

export function rethrowDuplicateSlug(error: unknown): never {
    if ((error as { code?: string })?.code === 'P2002') throw createError({ statusCode: 409, message: '這個網址代碼已經有其他節慶禮在用' })
    throw error
}

// 站長：活動清單（每個選項領走幾份、目前能不能領），新的在前
export async function listAdminFestivalGifts(): Promise<AdminFestivalGift[]> {
    const rows = await prisma.festivalGift.findMany({ orderBy: { id: 'desc' }, include: { claims: { select: { kitSlugs: true, couponIds: true } } } })
    const couponIds = [...new Set(rows.flatMap(row => row.couponIds))]
    const kitSlugs = [...new Set(rows.flatMap(row => row.kitSlugs))]
    const [coupons, settings, counts, reserved] = await prisma.$transaction([
        prisma.coupon.findMany({ where: { id: { in: couponIds } } }),
        ...kitStockQueries(kitSlugs),
    ])
    const remaining = toKitStock(kitSlugs, settings, counts, reserved)
    const couponById = new Map(coupons.map(coupon => [coupon.id, coupon]))
    return rows.map(row => ({
        id: row.id,
        slug: row.slug,
        name: row.name,
        title: row.title,
        description: row.description,
        message: row.message,
        mode: row.mode as FestivalGiftMode,
        kitSlugs: row.kitSlugs,
        couponIds: row.couponIds,
        isActive: row.isActive,
        startsAt: row.startsAt.toISOString(),
        endsAt: row.endsAt.toISOString(),
        createdAt: row.createdAt.toISOString(),
        claimCount: row.claims.length,
        options: [
            ...row.kitSlugs.map(slug => ({
                key: toKitOptionKey(slug),
                label: findKit(slug)?.title ?? `已下架的套件（${slug}）`,
                claimed: row.claims.filter(claim => claim.kitSlugs.includes(slug)).length,
                issue: kitIssue(slug, remaining),
            })),
            ...row.couponIds.map((id) => {
                const coupon = couponById.get(id)
                return {
                    key: toCouponOptionKey(id),
                    label: coupon ? `${coupon.name}（${coupon.title}）` : `已刪除的優惠券 #${id}`,
                    claimed: row.claims.filter(claim => claim.couponIds.includes(id)).length,
                    issue: getFestivalCouponSetupIssue(getCouponGrantIssue(coupon), coupon?.startsAt ?? null, row.startsAt),
                }
            }),
        ],
    }))
}

// 站長：新增／編輯表單的選項（所有套件、會員專屬券與目前能不能發）
export async function getFestivalGiftChoices() {
    const coupons = await prisma.coupon.findMany({ where: { distribution: CouponDistribution.會員專屬 }, orderBy: { id: 'desc' } })
    return {
        kits: listKits().map(toKitSummary),
        coupons: coupons.map(coupon => ({ id: coupon.id, name: coupon.name, title: coupon.title, issue: getCouponGrantIssue(coupon), startsAt: coupon.startsAt?.toISOString() ?? null })),
    }
}

// 站長：誰領了什麼（含 Email、暱稱與登入帳號名稱），新的在前
export async function listFestivalGiftClaims(gift: FestivalGift): Promise<AdminFestivalGiftClaim[]> {
    const claims = await prisma.festivalGiftClaim.findMany({ where: { festivalGiftId: gift.id }, orderBy: { id: 'desc' } })
    if (!claims.length) return []
    const userIds = [...new Set(claims.map(claim => claim.userId))]
    const couponIds = [...new Set(claims.flatMap(claim => claim.couponIds))]
    const [profiles, coupons, accounts] = await prisma.$transaction([
        prisma.profile.findMany({ where: { userId: { in: userIds } }, select: { userId: true, name: true } }),
        prisma.coupon.findMany({ where: { id: { in: couponIds } }, select: { id: true, name: true } }),
        accountNameQuery(userIds),
    ])
    const nicknames = new Map(profiles.map(profile => [profile.userId, profile.name]))
    const accountNames = new Map(accounts.map(account => [account.id, getAccountName(account.raw_user_meta_data)]))
    const couponNames = new Map(coupons.map(coupon => [coupon.id, coupon.name]))
    return claims.map(claim => ({
        id: claim.id,
        userId: claim.userId,
        email: claim.email,
        nickname: nicknames.get(claim.userId) ?? '',
        accountName: accountNames.get(claim.userId) ?? '',
        items: [
            ...claim.kitSlugs.map(slug => findKit(slug)?.title ?? slug),
            ...claim.couponIds.map(id => couponNames.get(id) ?? `已刪除的優惠券 #${id}`),
        ],
        optionKeys: [...claim.kitSlugs.map(toKitOptionKey), ...claim.couponIds.map(toCouponOptionKey)],
        createdAt: claim.createdAt.toISOString(),
    }))
}

// ---------- 前台 ----------

// 快取裡的活動：橫幅資料＋目前還能領的選項（券 id 只給 server 算會員提示用，不回給前台）
interface CachedFestivalGift { banner: FestivalGiftBanner, claimableKitSlugs: string[], claimableCouponIds: number[] }

// 進行中、而且還有禮物可以領的活動（禮物都送完、下架或券結束的活動不再宣傳）
// 快取裡保留還沒開始的，回應前再依時間過濾；站長管理節慶禮、數位套件與優惠券的寫入，以及會員領走最後一盒時會清掉這個快取
async function getActiveFestivalGifts(): Promise<CachedFestivalGift[]> {
    const cached = await getCachedPublicData(FESTIVAL_GIFTS_CACHE_KEY, loadPublicFestivalGifts)
    const now = new Date()
    return cached.filter(item => isFestivalGiftActive(item.banner, now) && (item.claimableKitSlugs.length || item.claimableCouponIds.length))
}

// 首頁與商店的橫幅
export async function getPublicFestivalGiftBanners(): Promise<FestivalGiftBanner[]> {
    return (await getActiveFestivalGifts()).map(item => item.banner)
}

async function loadPublicFestivalGifts(): Promise<CachedFestivalGift[]> {
    const rows = await prisma.festivalGift.findMany({ where: { isActive: true, endsAt: { gt: new Date() } }, orderBy: { startsAt: 'asc' } })
    const kitSlugs = [...new Set(rows.flatMap(row => row.kitSlugs))]
    const [coupons, settings, counts, reserved] = await prisma.$transaction([
        prisma.coupon.findMany({ where: { id: { in: [...new Set(rows.flatMap(row => row.couponIds))] } } }),
        ...kitStockQueries(kitSlugs),
    ])
    const stock = toKitStock(kitSlugs, settings, counts, reserved)
    const couponById = new Map(coupons.map(coupon => [coupon.id, coupon]))
    return rows.map((row) => {
        const claimable = listClaimableOptions(row, stock, couponById)
        return {
            banner: {
                slug: row.slug,
                title: row.title,
                description: row.description,
                kitSlugs: row.kitSlugs.filter(slug => findKit(slug)),
                couponCount: row.couponIds.length,
                startsAt: row.startsAt.toISOString(),
                endsAt: row.endsAt.toISOString(),
            },
            claimableKitSlugs: claimable.kitSlugs,
            claimableCouponIds: claimable.couponIds,
        }
    })
}

// 停用的活動前台當作不存在
async function requirePublicFestivalGift(event: H3Event): Promise<FestivalGift> {
    const slug = getRouterParam(event, 'slug')
    const row = isFestivalGiftSlug(slug) ? await prisma.festivalGift.findUnique({ where: { slug } }) : null
    if (!row || !row.isActive) throw createError({ statusCode: 404, message: NOT_FOUND })
    return row
}

// 領取頁：選項與目前能不能領（不含剩下幾盒、券的已用次數；已下架的套件、已刪除或不是會員專屬的券不列出）
export async function getFestivalGiftDetail(event: H3Event): Promise<FestivalGiftDetail> {
    return await buildFestivalGiftDetail(await requirePublicFestivalGift(event))
}

// 依活動產生領取頁資料：前台與站長預覽共用（站長預覽不管活動有沒有啟用）
export async function buildFestivalGiftDetail(gift: FestivalGift): Promise<FestivalGiftDetail> {
    const [coupons, settings, counts, reserved] = await prisma.$transaction([
        prisma.coupon.findMany({ where: { id: { in: gift.couponIds } } }),
        ...kitStockQueries(gift.kitSlugs),
    ])
    const stock = toKitStock(gift.kitSlugs, settings, counts, reserved)
    const options: FestivalGiftOption[] = [
        ...gift.kitSlugs.flatMap((slug) => {
            const kit = findKit(slug)
            if (!kit) return []
            const reason = kitIssue(slug, stock)
            return [{ key: toKitOptionKey(slug), type: 'kit' as const, kit: toKitSummary(kit), limited: !!stock.get(slug)?.limited, available: !reason, reason }]
        }),
        ...gift.couponIds.flatMap((id) => {
            const coupon = coupons.find(item => item.id === id)
            if (!coupon || coupon.distribution !== CouponDistribution.會員專屬) return []
            const issue = getCouponGrantIssue(coupon)
            return [{ key: toCouponOptionKey(id), type: 'coupon' as const, coupon: toSummary(coupon), available: !issue, reason: toFestivalCouponReason(issue) }]
        }),
    ]
    return {
        slug: gift.slug,
        title: gift.title,
        description: gift.description,
        mode: gift.mode as FestivalGiftMode,
        startsAt: gift.startsAt.toISOString(),
        endsAt: gift.endsAt.toISOString(),
        status: getFestivalGiftPhase(gift),
        options,
    }
}

// 這位會員的 Email 是否已驗證（帳號未刪除），回傳可用的 Email
async function findVerifiedEmail(userId: string): Promise<string | null> {
    const [user] = await findGrantableAuthUsers([userId], [])
    return user?.email ?? null
}

function describeClaimItems(kitSlugs: string[], coupons: { id: number, title: string }[], couponIds: number[]): string[] {
    return [
        ...kitSlugs.map(slug => `數位套件「${findKit(slug)?.title ?? slug}」`),
        ...couponIds.map(id => `優惠券「${coupons.find(coupon => coupon.id === id)?.title ?? '已刪除的優惠券'}」`),
    ]
}

// 登入者在這個活動的狀態：Email 是否已驗證、領過什麼、已經有哪些選項裡的會員專屬券
export async function getMyFestivalGiftStatus(event: H3Event, userId: string): Promise<MyFestivalGiftStatus> {
    const gift = await requirePublicFestivalGift(event)
    const [[claim, grants, kitGifts], email] = await Promise.all([
        prisma.$transaction([
            prisma.festivalGiftClaim.findUnique({ where: { festivalGiftId_userId: { festivalGiftId: gift.id, userId } } }),
            prisma.couponGrant.findMany({ where: { userId, couponId: { in: gift.couponIds } }, select: { couponId: true } }),
            prisma.digitalKitGift.findMany({ where: { userId, festivalGiftId: gift.id }, select: { id: true, kitSlug: true }, orderBy: { id: 'asc' } }),
        ]),
        findVerifiedEmail(userId),
    ])
    const coupons = claim?.couponIds.length ? await prisma.coupon.findMany({ where: { id: { in: claim.couponIds } }, select: { id: true, title: true } }) : []
    return {
        emailVerified: !!email,
        //領到的套件依目前還在的禮物列出：站長收回後就不再顯示（也就沒有拆禮物按鈕）
        claimed: claim
            ? { createdAt: claim.createdAt.toISOString(), kitGiftIds: kitGifts.map(item => item.id), kitSlugs: kitGifts.map(item => item.kitSlug), couponIds: claim.couponIds, items: describeClaimItems(kitGifts.map(item => item.kitSlug), coupons, claim.couponIds) }
            : null,
        ownedCouponIds: grants.map(grant => grant.couponId),
    }
}

// 頭像提示與橫幅：進行中的活動裡，這位會員還沒領、而且還有東西可以領的（能領的只剩自己已經有的券也不算），以及已經領過的
// 由會員摘要（server/api/me/summary.get.ts）回傳，分三段讓查詢跟其他讀取併進同一個 $transaction：
// getActiveFestivalGiftsForNotice 讀快取的進行中活動 → 有活動時才送 myFestivalGiftNoticeQueries → toMyFestivalGiftNotice 組出結果（規則在 utils/festivalGift.ts 的 buildMyFestivalGiftNotice）
export type ActiveFestivalGifts = CachedFestivalGift[]
export function getActiveFestivalGiftsForNotice(): Promise<ActiveFestivalGifts> {
    return getActiveFestivalGifts()
}

// 從節慶禮領到的套件不多，跟領取紀錄一起查（不必等拿到活動 id 再查一輪）；active 為空時不用查
export function myFestivalGiftNoticeQueries(userId: string, active: ActiveFestivalGifts) {
    return [
        prisma.festivalGiftClaim.findMany({ where: { userId, festivalGift: { slug: { in: active.map(item => item.banner.slug) } } }, select: { festivalGift: { select: { id: true, slug: true } } } }),
        prisma.couponGrant.findMany({ where: { userId, couponId: { in: [...new Set(active.flatMap(item => item.claimableCouponIds))] } }, select: { couponId: true } }),
        prisma.digitalKitGift.findMany({ where: { userId, festivalGiftId: { not: null } }, select: { id: true, kitSlug: true, festivalGiftId: true }, orderBy: { id: 'asc' } }),
    ] as const
}

type NoticeQueries = ReturnType<typeof myFestivalGiftNoticeQueries>
type NoticeQueryResults = readonly [Awaited<NoticeQueries[0]>, Awaited<NoticeQueries[1]>, Awaited<NoticeQueries[2]>]
export function toMyFestivalGiftNotice(active: ActiveFestivalGifts, [claimed, grants, kitGifts]: NoticeQueryResults): MyFestivalGiftNotice {
    return buildMyFestivalGiftNotice(active, claimed.map(item => item.festivalGift), grants.map(grant => grant.couponId), kitGifts)
}

// 會員領取：每人每個活動只能領一次；只能選一個時領 requested 那個，全部都能領時領所有目前可以領的
// 整個流程在一個交易裡：先鎖「這位會員 × 這個活動」擋連點，再依序鎖要送的套件（依 slug 排序）與券（依 id 排序）讀最新狀態再寫入，限量不會超送、券不會發給已停用或用完的
export async function claimFestivalGift(event: H3Event, user: { id: string }, requested: unknown): Promise<FestivalGiftClaimResult> {
    const gift = await requirePublicFestivalGift(event)
    const phase = getFestivalGiftPhase(gift)
    if (phase === 'upcoming') throw createError({ statusCode: 409, message: '活動還沒開始，請在活動期間再來領取' })
    if (phase === 'ended') throw createError({ statusCode: 409, message: '活動已經結束了' })
    const email = await findVerifiedEmail(user.id)
    if (!email) throw createError({ statusCode: 403, message: '請先完成 Email 驗證再領取' })

    const optionKeys = listFestivalGiftOptionKeys(gift)
    const mode = gift.mode as FestivalGiftMode
    //只能選一個時只檢查選的那個；全部都能領時全部檢查
    const candidates = mode === 'one' ? optionKeys.filter(key => key === requested) : optionKeys
    if (!candidates.length) throw createError({ statusCode: 400, message: '請選擇要領的禮物' })

    const result = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext(${`festival-gift:${gift.id}:${user.id}`}))`
        const existing = await tx.festivalGiftClaim.findUnique({ where: { festivalGiftId_userId: { festivalGiftId: gift.id, userId: user.id } }, select: { id: true } })
        if (existing) throw createError({ statusCode: 409, message: '你已經領過這個活動的禮物了' })

        const available = new Set<FestivalGiftOptionKey>()
        const lastBox = new Set<string>() // 只剩最後一盒的套件：這次領走就送完了
        const kitSlugs = candidates.filter(key => key.startsWith('kit:')).map(key => key.slice(4)).sort()
        for (const slug of kitSlugs) {
            if (!findKit(slug)) continue
            const { remaining } = await lockKitStock(tx, slug)
            if (remaining !== 0) available.add(toKitOptionKey(slug))
            if (remaining === 1) lastBox.add(slug)
        }
        const couponIds = candidates.filter(key => key.startsWith('coupon:')).map(key => Number(key.slice(7))).sort((a, b) => a - b)
        const lockedCoupons: Coupon[] = []
        for (const id of couponIds) {
            await lockCoupon(tx, id)
            const coupon = await tx.coupon.findUnique({ where: { id } }) ?? undefined
            if (coupon) lockedCoupons.push(coupon)
            const owned = await tx.couponGrant.count({ where: { couponId: id, userId: user.id } })
            if (!getCouponGrantIssue(coupon) && !owned) available.add(toCouponOptionKey(id))
        }

        const picked = pickFestivalGiftClaim(mode, optionKeys, available, requested)
        if (picked.error !== undefined) throw createError({ statusCode: 409, message: mode === 'one' ? '這個禮物剛好被領完或你已經有了，請重新整理後選擇其他禮物' : picked.error })
        const grantedKits = picked.data.filter(key => key.startsWith('kit:')).map(key => key.slice(4))
        const grantedCoupons = picked.data.filter(key => key.startsWith('coupon:')).map(key => Number(key.slice(7)))

        const kitGiftIds: number[] = []
        for (const slug of grantedKits) {
            const created = await tx.digitalKitGift.create({ data: { kitSlug: slug, userId: user.id, email, message: gift.message, festivalGiftId: gift.id }, select: { id: true } })
            kitGiftIds.push(created.id)
        }
        if (grantedCoupons.length) await tx.couponGrant.createMany({ data: grantedCoupons.map(couponId => ({ couponId, userId: user.id, email })), skipDuplicates: true })
        //只送模幣的券領到就入帳（券已在上面鎖住並確認可發）
        for (const coupon of lockedCoupons) if (grantedCoupons.includes(coupon.id)) await settleCoinCouponGrants(tx, coupon, [{ id: user.id, email }])
        await tx.festivalGiftClaim.create({ data: { festivalGiftId: gift.id, userId: user.id, email, kitSlugs: grantedKits, couponIds: grantedCoupons } })
        const coupons = grantedCoupons.length ? await tx.coupon.findMany({ where: { id: { in: grantedCoupons } }, select: { id: true, title: true } }) : []
        return { kitGiftIds, couponIds: grantedCoupons, items: describeClaimItems(grantedKits, coupons, grantedCoupons), grantedKits, soldOut: grantedKits.some(slug => lastBox.has(slug)) }
    }, KIT_STOCK_LOCK_TRANSACTION).catch((error) => {
        if ((error as { code?: string })?.code === 'P2002') throw createError({ statusCode: 409, message: '你已經領過這個活動的禮物了' })
        throw error
    })

    //套件送出會改到剩下的盒數，買就送宣傳要跟著更新（送完的活動不再宣傳）；領走最後一盒時節慶禮橫幅、會員提示與商店的售完標示也要更新
    if (result.grantedKits.length) await clearPublicCacheKeys(result.soldOut ? ['kit-promotions', FESTIVAL_GIFTS_CACHE_KEY, SHOP_KITS_CACHE_KEY] : ['kit-promotions'])
    return { kitGiftIds: result.kitGiftIds, kitSlugs: result.grantedKits, couponIds: result.couponIds, items: result.items }
}
