import type { H3Event } from 'h3'
import type { Coupon } from '@prisma/client'
import { prisma } from '@/server/utils/prisma'
import { sendUserMails } from '@/server/utils/orderMail'
import { getMailBrand } from '@/server/utils/siteSetting'
import { lockCoupon, toAdminCoupon, toCouponRule } from '@/server/utils/coupon'
import { CouponDistribution, type AdminCoupon, type AdminCouponDetail, type CouponBuyer, type CouponGrantResult } from '~/types/coupon'
import { COUPON_GRANT_EMAILS_MAX, getCouponLimitError, toCouponSummary } from '~/utils/coupon'
import { buildCouponGrantedMail } from '~/utils/couponMail'
import { parsePositiveInt } from '~/utils/parsePositiveInt'
import { isUuid } from '~/utils/uuid'

// 站長管理優惠券用（呼叫端第一行要先 requireOwner）：清單、發放與使用紀錄、發券、可勾選的買家
// 會員 Email 只在這裡查詢與回傳給站長，不進公開 API

export async function listAdminCoupons(): Promise<AdminCoupon[]> {
    const coupons = await prisma.coupon.findMany({ include: { _count: { select: { grants: true } } }, orderBy: { id: 'desc' } })
    return coupons.map(toAdminCoupon)
}

// 路由參數的優惠券 id：不合法或不存在一律回 404
export async function requireCoupon(event: H3Event) {
    const id = parsePositiveInt(event.context.params?.id)
    const coupon = id ? await prisma.coupon.findUnique({ where: { id } }) : null
    if (!coupon) throw createError({ statusCode: 404, message: '找不到這張優惠券，可能已被刪除' })
    return coupon
}

// 單張券的發放名單（含每人用了幾次，不算已退回的）與使用紀錄（訂單編號、下單者 Email；確認入帳前取消的標示退回時間）
export async function loadCouponDetail(couponId: number): Promise<AdminCouponDetail> {
    const [grants, redemptions] = await prisma.$transaction([
        prisma.couponGrant.findMany({ where: { couponId }, orderBy: { createdAt: 'desc' } }),
        prisma.couponRedemption.findMany({
            where: { couponId },
            include: { order: { select: { orderNo: true, receiverEmail: true } } },
            orderBy: { createdAt: 'desc' },
        }),
    ])
    const usedBy = new Map<string, number>()
    for (const redemption of redemptions) if (!redemption.releasedAt) usedBy.set(redemption.userId, (usedBy.get(redemption.userId) ?? 0) + 1)
    return {
        grants: grants.map(grant => ({ id: grant.id, userId: grant.userId, email: grant.email, createdAt: grant.createdAt.toISOString(), usedCount: usedBy.get(grant.userId) ?? 0 })),
        redemptions: redemptions.map(redemption => ({
            id: redemption.id,
            orderNo: redemption.order.orderNo,
            email: redemption.order.receiverEmail,
            discount: redemption.discount,
            createdAt: redemption.createdAt.toISOString(),
            releasedAt: redemption.releasedAt?.toISOString() ?? null,
        })),
    }
}

// 下過單的會員（最近一筆訂單的姓名與 Email），站長發會員專屬券時勾選；站長在訂單管理本來就看得到這些資料
export async function getCouponBuyers(): Promise<CouponBuyer[]> {
    const rows = await prisma.order.findMany({
        distinct: ['userId'],
        orderBy: { createdAt: 'desc' },
        select: { userId: true, receiverEmail: true, receiverName: true },
    })
    return rows.map(row => ({ userId: row.userId, email: row.receiverEmail, name: row.receiverName }))
}

type AuthUserRow = { id: string, email: string | null }

// 依 id 或 Email 找可以發券的登入帳號（Supabase auth.users，只在 server 端查）：只取 Email 已驗證、沒被刪除的帳號，避免通知信寄到不屬於本人的信箱
async function findAuthUsers(userIds: string[], emails: string[]): Promise<AuthUserRow[]> {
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

// 已停用、已過期或已用完的券不能發放，避免寄出「可以使用」的通知信後會員卻用不了；還沒開始的可以先發（信裡會寫期間）
function requireGrantable(coupon: Coupon) {
    const error = getCouponLimitError({ ...coupon, startsAt: null, perUserLimit: null }, 0)
    if (error) throw createError({ statusCode: 409, message: `${error}，不能發放；請先編輯優惠券` })
}

// 發會員專屬券：userIds 來自買家清單、emails 為站長輸入；已發過的略過，新發的寄信通知（寄信失敗不影響發券）
export async function grantCoupon(couponId: number, rawUserIds: unknown, emails: string[]): Promise<CouponGrantResult> {
    const coupon = await prisma.coupon.findUnique({ where: { id: couponId } })
    if (!coupon) throw createError({ statusCode: 404, message: '找不到這張優惠券，可能已被刪除' })
    if (coupon.distribution !== CouponDistribution.會員專屬) throw createError({ statusCode: 409, message: '只有「指定會員專屬」的優惠券可以發給會員' })
    requireGrantable(coupon)
    const userIds = Array.isArray(rawUserIds) ? rawUserIds.filter(isUuid) : []
    if (Array.isArray(rawUserIds) && userIds.length !== rawUserIds.length) throw createError({ statusCode: 400, message: '會員資料不正確，請重新整理後再試' })
    if (!userIds.length && !emails.length) throw createError({ statusCode: 400, message: '請選擇會員或輸入 Email' })
    if (userIds.length > COUPON_GRANT_EMAILS_MAX) throw createError({ statusCode: 400, message: `一次最多勾選 ${COUPON_GRANT_EMAILS_MAX} 位會員` })

    const users = (await findAuthUsers(userIds, emails)).filter((user): user is { id: string, email: string } => !!user.email)
    const foundEmails = new Set(users.map(user => user.email.toLowerCase()))
    const notFoundEmails = emails.filter(email => !foundEmails.has(email))
    //勾選的會員裡帳號已刪除或 Email 未驗證的人數，回報給站長
    const foundIds = new Set(users.map(user => user.id))
    const unavailableUsers = userIds.filter(id => !foundIds.has(id)).length
    //鎖住券再確認仍是會員專屬並寫入，跟改發放方式、刪除同一把鎖；只寄信給這次真的新增的會員
    const newUsers = await prisma.$transaction(async (tx) => {
        await lockCoupon(tx, couponId)
        const latest = await tx.coupon.findUnique({ where: { id: couponId } })
        if (!latest) throw createError({ statusCode: 404, message: '找不到這張優惠券，可能已被刪除' })
        if (latest.distribution !== CouponDistribution.會員專屬) throw createError({ statusCode: 409, message: '只有「指定會員專屬」的優惠券可以發給會員' })
        requireGrantable(latest)
        const existing = await tx.couponGrant.findMany({ where: { couponId, userId: { in: users.map(user => user.id) } }, select: { userId: true } })
        const existingIds = new Set(existing.map(grant => grant.userId))
        const created = users.filter(user => !existingIds.has(user.id))
        if (created.length) {
            await tx.couponGrant.createMany({ data: created.map(user => ({ couponId, userId: user.id, email: user.email })), skipDuplicates: true })
        }
        return created
    })

    const { public: { siteUrl } } = useRuntimeConfig()
    const summary = toCouponSummary({ ...coupon, ...toCouponRule(coupon), distribution: coupon.distribution as CouponDistribution })
    const mail = buildCouponGrantedMail(summary, { myCouponsUrl: `${siteUrl}/User/Coupons`, shopUrl: `${siteUrl}/shop`, brand: await getMailBrand() })
    await sendUserMails(newUsers.map(user => user.email), mail)

    return { granted: newUsers.length, skipped: users.length - newUsers.length, notFoundEmails, unavailableUsers, detail: await loadCouponDetail(couponId) }
}
