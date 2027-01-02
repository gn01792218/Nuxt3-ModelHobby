import { getRequestUser } from '@/server/utils/authUser'
import { myProfileQuery } from '@/server/utils/memberProfile'
import { unopenedGiftCountQuery } from '@/server/utils/digitalKit'
import { getActiveFestivalGiftsForNotice, myFestivalGiftNoticeQueries, toMyFestivalGiftNotice } from '@/server/utils/festivalGift'
import { myCouponsQueries, toMyCouponsResponse } from '@/server/utils/coupon'
import { myPokeChanceQuery, pendingPokePrizesQuery, toPokePendingPrizes } from '@/server/utils/pokeGame'
import { myStoreCreditQuery } from '@/server/utils/storeCredit'
import { getPublicSiteSettings } from '@/server/utils/siteSetting'
import { prisma } from '@/server/utils/prisma'
import type { MemberSummary } from '~/types/member'
import { toMyProfile } from '~/utils/member'
import { countUsableMyCoupons } from '~/utils/coupon'

// 會員：頁首頭像選單一次要的資料（暱稱與簡介、未拆封禮物數、可用優惠券張數、購物金餘額、節慶禮提示、洞洞樂剩餘次數與待寄獎品），限登入，userId 只取自 token
// 進行中的節慶禮與網站設定讀公開快取（跟驗證 token 同時進行，內容對所有人相同），會員自己的讀取全部併進同一個 $transaction，一趟資料庫往返
export default defineEventHandler(async (event): Promise<MemberSummary> => {
    const [user, active, settings] = await Promise.all([getRequestUser(event), getActiveFestivalGiftsForNotice(), getPublicSiteSettings()])
    if (!user) throw createError({ statusCode: 401, message: '請先登入' })
    setResponseHeader(event, 'Cache-Control', 'private, no-store')
    const now = new Date()
    const pokeChances = (chance: { balance: number } | null) => settings.pokeGameEnabled ? chance?.balance ?? 0 : null
    const base = [myProfileQuery(user.id), unopenedGiftCountQuery(user.id), myPokeChanceQuery(user.id), pendingPokePrizesQuery(user.id), myStoreCreditQuery(user.id), ...myCouponsQueries(user.id, now)] as const
    if (!active.length) {
        const [profile, unopenedGifts, chance, pendingPrizes, credit, grants, sitewide, redemptions] = await prisma.$transaction([...base])
        return {
            profile: toMyProfile(profile),
            unopenedGifts,
            usableCoupons: countUsableMyCoupons(toMyCouponsResponse(grants, sitewide, redemptions, now)),
            festivalGifts: { unclaimed: [], claimed: [] },
            pokeChances: pokeChances(chance),
            pokePendingPrizes: settings.pokeGameEnabled ? toPokePendingPrizes(pendingPrizes) : null,
            storeCredit: credit?.balance ?? 0,
        }
    }
    const [profile, unopenedGifts, chance, pendingPrizes, credit, grants, sitewide, redemptions, ...notice] = await prisma.$transaction([...base, ...myFestivalGiftNoticeQueries(user.id, active)])
    return {
        profile: toMyProfile(profile),
        unopenedGifts,
        usableCoupons: countUsableMyCoupons(toMyCouponsResponse(grants, sitewide, redemptions, now)),
        festivalGifts: toMyFestivalGiftNotice(active, notice),
        pokeChances: pokeChances(chance),
        pokePendingPrizes: settings.pokeGameEnabled ? toPokePendingPrizes(pendingPrizes) : null,
        storeCredit: credit?.balance ?? 0,
    }
})
