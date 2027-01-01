import type { H3Event } from 'h3'
import type { Coupon, FestivalGift } from '@prisma/client'
import { prisma } from '@/server/utils/prisma'
import { getCachedPublicData, clearPublicCacheKeys } from '@/server/utils/publicCache'
import { findGrantableAuthUsers } from '@/server/utils/memberAdmin'
import { lockCoupon, toCouponRule } from '@/server/utils/coupon'
import { KIT_STOCK_LOCK_TRANSACTION, lockKitStock } from '@/server/utils/digitalKit'
import { findKit, listKits } from '@/server/kits'
import { CouponDistribution } from '~/types/coupon'
import type {
    AdminFestivalGift, AdminFestivalGiftClaim, FestivalGiftBanner, FestivalGiftClaimResult, FestivalGiftDetail, FestivalGiftInput,
    FestivalGiftMode, FestivalGiftOption, FestivalGiftOptionKey, MyFestivalGiftStatus, UnclaimedFestivalGift,
} from '~/types/festivalGift'
import { getCouponLimitError, toCouponSummary } from '~/utils/coupon'
import { getKitStockRemaining, toKitSummary } from '~/utils/digitalKit'
import { getFestivalGiftPhase, isFestivalGiftActive, isFestivalGiftSlug, listFestivalGiftOptionKeys, pickFestivalGiftClaim, toCouponOptionKey, toKitOptionKey } from '~/utils/festivalGift'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 節慶禮的 server 端流程：站長管理（呼叫端第一行要先 requireOwner）、前台橫幅與領取頁、會員領取；規則見 docs/festival-gift.md
// 會員 Email 只回給站長；公開 API 只回活動名稱、說明、期間與選項（套件摘要、券給會員看的摘要），不回剩下幾盒、券的已用次數

const NOT_FOUND = '找不到這個活動，可能已結束或被刪除'
export const FESTIVAL_GIFTS_CACHE_KEY = 'festival-gifts'

// 券能不能當成節慶禮發：要是會員專屬，且沒停用、沒過期、沒用完（還沒開始的可以，跟站長手動發券相同）
function getCouponGrantIssue(coupon: Coupon | undefined): string | null {
    if (!coupon) return '優惠券已刪除'
    if (coupon.distribution !== CouponDistribution.會員專屬) return '不是「指定會員專屬」的優惠券'
    return getCouponLimitError({ ...coupon, startsAt: null, perUserLimit: null }, 0)
}

function toSummary(coupon: Coupon) {
    return toCouponSummary({ ...coupon, ...toCouponRule(coupon), distribution: coupon.distribution as CouponDistribution })
}

// 套件限量：查詢分成兩段，讓呼叫端跟其他讀取放進同一個 $transaction 批次送出，再用 toKitStock 算出每盒剩下幾盒
const kitSettingsQuery = (slugs: string[]) => prisma.digitalKitSetting.findMany({ where: { kitSlug: { in: slugs } }, select: { kitSlug: true, stockLimit: true } })
const kitGivenQuery = (slugs: string[]) => prisma.digitalKitGift.groupBy({ by: ['kitSlug'], where: { kitSlug: { in: slugs } }, _count: { _all: true }, orderBy: { kitSlug: 'asc' } })
interface KitStock { remaining: number | null, limited: boolean } // remaining：null 不限量
function toKitStock(slugs: string[], settings: { kitSlug: string, stockLimit: number | null }[], counts: { kitSlug: string, _count: unknown }[]): Map<string, KitStock> {
    const limits = new Map(settings.map(setting => [setting.kitSlug, setting.stockLimit]))
    const given = new Map(counts.map(row => [row.kitSlug, (row._count as { _all: number })._all]))
    return new Map(slugs.map((slug) => {
        const limit = limits.get(slug) ?? null
        return [slug, { remaining: getKitStockRemaining(limit, given.get(slug) ?? 0), limited: limit !== null }]
    }))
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

// 新加入的套件要存在、券要是可以發的會員專屬券；原本就在活動裡的不再檢查（套件送完、券過期後仍能編輯、停用活動）
export async function requireValidFestivalGift(input: FestivalGiftInput, current?: FestivalGift) {
    const addedKits = input.kitSlugs.filter(slug => !current?.kitSlugs.includes(slug))
    const missingKit = addedKits.find(slug => !findKit(slug))
    if (missingKit) throw createError({ statusCode: 400, message: `找不到套件「${missingKit}」` })
    const addedCoupons = input.couponIds.filter(id => !current?.couponIds.includes(id))
    if (!addedCoupons.length) return
    const coupons = await prisma.coupon.findMany({ where: { id: { in: addedCoupons } } })
    for (const id of addedCoupons) {
        const coupon = coupons.find(item => item.id === id)
        const issue = getCouponGrantIssue(coupon)
        if (issue) throw createError({ statusCode: 400, message: `優惠券 #${id}${coupon ? `「${coupon.name}」` : ''}不能加入：${issue}` })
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
    const [coupons, settings, counts] = await prisma.$transaction([
        prisma.coupon.findMany({ where: { id: { in: couponIds } } }),
        kitSettingsQuery(kitSlugs),
        kitGivenQuery(kitSlugs),
    ])
    const remaining = toKitStock(kitSlugs, settings, counts)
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
                    issue: getCouponGrantIssue(coupon),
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
        coupons: coupons.map(coupon => ({ id: coupon.id, name: coupon.name, title: coupon.title, issue: getCouponGrantIssue(coupon) })),
    }
}

// 站長：誰領了什麼（含 Email），新的在前
export async function listFestivalGiftClaims(gift: FestivalGift): Promise<AdminFestivalGiftClaim[]> {
    const claims = await prisma.festivalGiftClaim.findMany({ where: { festivalGiftId: gift.id }, orderBy: { id: 'desc' } })
    const userIds = [...new Set(claims.map(claim => claim.userId))]
    const couponIds = [...new Set(claims.flatMap(claim => claim.couponIds))]
    const [profiles, coupons] = await prisma.$transaction([
        prisma.profile.findMany({ where: { userId: { in: userIds } }, select: { userId: true, name: true } }),
        prisma.coupon.findMany({ where: { id: { in: couponIds } }, select: { id: true, name: true } }),
    ])
    const nicknames = new Map(profiles.map(profile => [profile.userId, profile.name]))
    const couponNames = new Map(coupons.map(coupon => [coupon.id, coupon.name]))
    return claims.map(claim => ({
        id: claim.id,
        userId: claim.userId,
        email: claim.email,
        nickname: nicknames.get(claim.userId) ?? '',
        items: [
            ...claim.kitSlugs.map(slug => findKit(slug)?.title ?? slug),
            ...claim.couponIds.map(id => couponNames.get(id) ?? `已刪除的優惠券 #${id}`),
        ],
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
    const [coupons, settings, counts] = await prisma.$transaction([
        prisma.coupon.findMany({ where: { id: { in: [...new Set(rows.flatMap(row => row.couponIds))] } } }),
        kitSettingsQuery(kitSlugs),
        kitGivenQuery(kitSlugs),
    ])
    const stock = toKitStock(kitSlugs, settings, counts)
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
    const [coupons, settings, counts] = await prisma.$transaction([
        prisma.coupon.findMany({ where: { id: { in: gift.couponIds } } }),
        kitSettingsQuery(gift.kitSlugs),
        kitGivenQuery(gift.kitSlugs),
    ])
    const stock = toKitStock(gift.kitSlugs, settings, counts)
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
            const reason = getCouponGrantIssue(coupon)
            return [{ key: toCouponOptionKey(id), type: 'coupon' as const, coupon: toSummary(coupon), available: !reason, reason: reason ? '優惠券已領完或已結束' : null }]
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
            ? { createdAt: claim.createdAt.toISOString(), kitGiftIds: kitGifts.map(item => item.id), couponIds: claim.couponIds, items: describeClaimItems(kitGifts.map(item => item.kitSlug), coupons, claim.couponIds) }
            : null,
        ownedCouponIds: grants.map(grant => grant.couponId),
    }
}

// 頭像提示：進行中、這位會員還沒領、而且還有東西可以領的活動（能領的只剩自己已經有的券也不算）
export async function listUnclaimedFestivalGifts(userId: string): Promise<UnclaimedFestivalGift[]> {
    const active = await getActiveFestivalGifts()
    if (!active.length) return []
    const [claimed, grants] = await prisma.$transaction([
        prisma.festivalGiftClaim.findMany({ where: { userId, festivalGift: { slug: { in: active.map(item => item.banner.slug) } } }, select: { festivalGift: { select: { slug: true } } } }),
        prisma.couponGrant.findMany({ where: { userId, couponId: { in: [...new Set(active.flatMap(item => item.claimableCouponIds))] } }, select: { couponId: true } }),
    ])
    const claimedSlugs = new Set(claimed.map(item => item.festivalGift.slug))
    const owned = new Set(grants.map(grant => grant.couponId))
    return active
        .filter(item => !claimedSlugs.has(item.banner.slug) && (item.claimableKitSlugs.length || item.claimableCouponIds.some(id => !owned.has(id))))
        .map(({ banner }) => ({ slug: banner.slug, title: banner.title, endsAt: banner.endsAt }))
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
        for (const id of couponIds) {
            await lockCoupon(tx, id)
            const coupon = await tx.coupon.findUnique({ where: { id } }) ?? undefined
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
        await tx.festivalGiftClaim.create({ data: { festivalGiftId: gift.id, userId: user.id, email, kitSlugs: grantedKits, couponIds: grantedCoupons } })
        const coupons = grantedCoupons.length ? await tx.coupon.findMany({ where: { id: { in: grantedCoupons } }, select: { id: true, title: true } }) : []
        return { kitGiftIds, couponIds: grantedCoupons, items: describeClaimItems(grantedKits, coupons, grantedCoupons), grantedKits, soldOut: grantedKits.some(slug => lastBox.has(slug)) }
    }, KIT_STOCK_LOCK_TRANSACTION).catch((error) => {
        if ((error as { code?: string })?.code === 'P2002') throw createError({ statusCode: 409, message: '你已經領過這個活動的禮物了' })
        throw error
    })

    //套件送出會改到剩下的盒數，買就送宣傳要跟著更新（送完的活動不再宣傳）；領走最後一盒時節慶禮橫幅與會員提示也要更新
    if (result.grantedKits.length) await clearPublicCacheKeys(result.soldOut ? ['kit-promotions', FESTIVAL_GIFTS_CACHE_KEY] : ['kit-promotions'])
    return { kitGiftIds: result.kitGiftIds, couponIds: result.couponIds, items: result.items }
}
