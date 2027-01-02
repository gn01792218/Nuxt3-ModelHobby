import { prisma } from '@/server/utils/prisma'
import { getCoinSummary } from '@/server/utils/coin'
import type { AdminMember, AdminMemberDetail } from '~/types/member'
import type { OrderStatus } from '~/types/order'
import { mergeMemberStats, type MemberAuthRow } from '~/utils/member'
import { PAID_ORDER_STATUSES } from '~/utils/order'

// 站長會員管理用（呼叫端第一行要先 requireOwner）：會員清單與單一會員詳細資料
// 會員帳號（Supabase auth.users）只在 server 端查，只取需要的欄位；Email、簡介等個資只回給站長，不進公開 API 與快取

const statsOrderBy = { userId: 'asc' } as const

// 會員清單需要的 7 個查詢（帳號＋各資料表統計）；userId 有值時只查這位會員。回傳查詢陣列，讓呼叫端跟其他查詢放進同一批 $transaction
function memberQueries(userId?: string) {
    const userFilter = userId ? { userId } : {}
    return [
        userId
            ? prisma.$queryRaw<MemberAuthRow[]>`SELECT "id"::text AS "id", "email", "email_confirmed_at", "created_at", "last_sign_in_at", "raw_user_meta_data" FROM auth.users WHERE "id" = ${userId}::uuid AND "deleted_at" IS NULL`
            : prisma.$queryRaw<MemberAuthRow[]>`SELECT "id"::text AS "id", "email", "email_confirmed_at", "created_at", "last_sign_in_at", "raw_user_meta_data" FROM auth.users WHERE "deleted_at" IS NULL`,
        prisma.profile.findMany({ where: userFilter, select: { userId: true, name: true } }),
        prisma.order.groupBy({ by: ['userId'], where: { ...userFilter, status: { in: PAID_ORDER_STATUSES } }, _count: { _all: true }, _sum: { total: true }, orderBy: statsOrderBy }),
        prisma.order.groupBy({ by: ['userId'], where: userFilter, _max: { createdAt: true }, orderBy: statsOrderBy }),
        prisma.couponGrant.groupBy({ by: ['userId'], where: userFilter, _count: { _all: true }, orderBy: statsOrderBy }),
        prisma.couponRedemption.groupBy({ by: ['userId'], where: { ...userFilter, releasedAt: null, orderId: { not: null } }, _count: { _all: true }, orderBy: statsOrderBy }),
        prisma.favorite.groupBy({ by: ['userId'], where: userFilter, _count: { _all: true }, orderBy: statsOrderBy }),
    ] as const
}
const MEMBER_QUERY_COUNT = 7

type GroupCountRow = { userId: string, _count?: { _all?: number } | true }
const countOf = (row: GroupCountRow) => (typeof row._count === 'object' ? row._count._all ?? 0 : 0)

// memberQueries 的結果合併成會員清單
function toMembers(results: unknown[]): AdminMember[] {
    const [users, profiles, paidOrders, lastOrders, grants, redemptions, favorites] = results as [
        MemberAuthRow[],
        { userId: string, name: string }[],
        (GroupCountRow & { _sum?: { total: number | null } })[],
        { userId: string, _max?: { createdAt: Date | null } }[],
        GroupCountRow[],
        GroupCountRow[],
        GroupCountRow[],
    ]
    const counts = (rows: GroupCountRow[]) => rows.map(row => ({ userId: row.userId, count: countOf(row) }))
    return mergeMemberStats(users, {
        profiles,
        paidOrders: paidOrders.map(row => ({ userId: row.userId, count: countOf(row), total: row._sum?.total ?? 0 })),
        lastOrders: lastOrders.map(row => ({ userId: row.userId, createdAt: row._max?.createdAt ?? null })),
        grants: counts(grants),
        redemptions: counts(redemptions),
        favorites: counts(favorites),
    })
}

export async function listAdminMembers(): Promise<AdminMember[]> {
    return toMembers(await prisma.$transaction([...memberQueries()]))
}

// 單一會員：清單欄位＋簡介、全部訂單、拿到的專屬券、用券紀錄、收藏的作品一批送出，模幣同時另外查；帳號不存在回 null
export async function getAdminMemberDetail(userId: string): Promise<AdminMemberDetail | null> {
    const [results, coins] = await Promise.all([prisma.$transaction([
        ...memberQueries(userId),
        prisma.profile.findUnique({ where: { userId }, select: { bio: true } }),
        prisma.order.findMany({ where: { userId }, select: { orderNo: true, status: true, total: true, createdAt: true }, orderBy: { createdAt: 'desc' } }),
        prisma.couponGrant.findMany({ where: { userId }, select: { createdAt: true, coupon: { select: { id: true, name: true, title: true } } }, orderBy: { createdAt: 'desc' } }),
        prisma.couponRedemption.findMany({
            where: { userId, releasedAt: null },
            select: { id: true, couponId: true, discount: true, createdAt: true, coupon: { select: { title: true } }, order: { select: { orderNo: true } } },
            orderBy: { createdAt: 'desc' },
        }),
        prisma.favorite.findMany({
            where: { userId },
            select: { model: { select: { id: true, name_zh: true, display_name: true, main_img: true, finish_infos: { select: { gallery: true } } } } },
            orderBy: { createdAt: 'desc' },
        }),
    ]), getCoinSummary(userId)])
    const [member] = toMembers(results.slice(0, MEMBER_QUERY_COUNT))
    if (!member) return null
    const [profile, orders, grants, redemptions, favorites] = results.slice(MEMBER_QUERY_COUNT) as [
        { bio: string } | null,
        { orderNo: string, status: number, total: number, createdAt: Date }[],
        { createdAt: Date, coupon: { id: number, name: string, title: string } }[],
        { id: number, couponId: number, discount: number, createdAt: Date, coupon: { title: string }, order: { orderNo: string } | null }[],
        { model: AdminMemberDetail['favorites'][number] }[],
    ]
    const usedByCoupon = new Map<number, number>()
    for (const redemption of redemptions) usedByCoupon.set(redemption.couponId, (usedByCoupon.get(redemption.couponId) ?? 0) + 1)
    return {
        ...member,
        bio: profile?.bio ?? '',
        orders: orders.map(order => ({ ...order, status: order.status as OrderStatus, createdAt: order.createdAt.toISOString() })),
        coupons: grants.map(grant => ({
            couponId: grant.coupon.id,
            name: grant.coupon.name,
            title: grant.coupon.title,
            grantedAt: grant.createdAt.toISOString(),
            usedCount: usedByCoupon.get(grant.coupon.id) ?? 0,
        })),
        redemptions: redemptions.map(redemption => ({
            id: redemption.id,
            couponTitle: redemption.coupon.title,
            orderNo: redemption.order?.orderNo ?? null,
            discount: redemption.discount,
            createdAt: redemption.createdAt.toISOString(),
        })),
        favorites: favorites.map(favorite => favorite.model),
        coins,
    }
}

type AuthUserRow = { id: string, email: string | null }

// 依會員 id 查登入帳號帶的名稱（例如 Google 名稱，getAccountName），給站長的紀錄顯示會員名稱用；回傳查詢讓呼叫端放進同一批 $transaction，已刪除的帳號不列出
export function accountNameQuery(userIds: string[]) {
    return prisma.$queryRaw<{ id: string, raw_user_meta_data: Record<string, unknown> | null }[]>`SELECT "id"::text AS "id", "raw_user_meta_data" FROM auth.users WHERE "id" = ANY(${userIds}::uuid[]) AND "deleted_at" IS NULL`
}

// 依 id 或 Email 找可以發券、送禮的登入帳號（Supabase auth.users，只在 server 端查）：只取 Email 已驗證、沒被刪除的帳號，避免通知信寄到不屬於本人的信箱
export async function findGrantableAuthUsers(userIds: string[], emails: string[]): Promise<AuthUserRow[]> {
    const [byId, byEmail] = await Promise.all([
        userIds.length
            ? prisma.$queryRaw<AuthUserRow[]>`SELECT "id"::text AS "id", "email" FROM auth.users WHERE "id" = ANY(${userIds}::uuid[]) AND "email_confirmed_at" IS NOT NULL AND "deleted_at" IS NULL`
            : Promise.resolve([]),
        emails.length
            ? prisma.$queryRaw<AuthUserRow[]>`SELECT "id"::text AS "id", "email" FROM auth.users WHERE lower("email") = ANY(${emails}::text[]) AND "email_confirmed_at" IS NOT NULL AND "deleted_at" IS NULL`
            : Promise.resolve([]),
    ])
    const users = new Map<string, AuthUserRow>()
    for (const user of [...byId, ...byEmail]) users.set(user.id, user)
    return [...users.values()]
}
