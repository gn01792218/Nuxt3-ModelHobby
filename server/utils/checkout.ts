import { prisma } from '@/server/utils/prisma'
import { findActivePaymentInfo } from '@/server/utils/paymentAccount'
import { releaseExpiredOrders, userHoldStatusQueries } from '@/server/utils/order'
import { getCachedPublicListings } from '@/server/utils/publicListings'
import { getPublicShippingFeeTable } from '@/server/utils/shippingFee'
import { getPublicAddOnOffers } from '@/server/utils/addOn'
import { getPublicSiteVacation } from '@/server/utils/shopVacation'
import { listPendingPokePrizes, loadPokeSettings } from '@/server/utils/pokeGame'
import { getStoreCreditBalance } from '@/server/utils/storeCredit'
import { buildCheckoutStatus, toUserHoldStatus } from '~/utils/order'
import { isPaymentInfoConfigured } from '~/utils/shopPaymentInfo'
import { getPokeBuyOffer } from '~/utils/storeCredit'
import type { CheckoutData, CheckoutStatus } from '~/types/order'
import type { PublicListingSummary } from '~/types/shop'

// 結帳頁狀態（GET /api/shop/checkout-status 與 checkout-data 共用）：收款帳號只回是否已設定，跟登入者的待付款狀況一起用 $transaction 批次送出
export async function getCheckoutStatus(userId: string): Promise<CheckoutStatus> {
    const [pending, myship, held] = userHoldStatusQueries(userId)
    const [paymentInfo, pendingOrders, pendingMyshipOrders, heldResult] = await prisma.$transaction([findActivePaymentInfo(), pending, myship, held])
    return buildCheckoutStatus(isPaymentInfoConfigured(paymentInfo), toUserHoldStatus(pendingOrders, pendingMyshipOrders, heldResult._sum.quantity))
}

// 結帳頁一次要的資料：公開的部分沿用各自公開 API 的函式（同樣的欄位過濾與公開快取），只有結帳狀態依登入者查資料庫
// 先處理逾期訂單（同公開商品 API，1 分鐘內只查一次），釋放出的數量與待付款筆數才會反映在這次回應
// 公開資料走 getCachedPublicData，快取未命中才查資料庫，沒辦法併進同一個 $transaction，改用 Promise.all 同時進行
export async function getCheckoutData(userId: string): Promise<CheckoutData> {
    await releaseExpiredOrders({ throttle: true })
    const [listings, status, feeTable, addOnOffers, vacation, pokePrizes, storeCredit, pokeSettings] = await Promise.all([
        getCachedPublicListings(),
        getCheckoutStatus(userId),
        getPublicShippingFeeTable(),
        getPublicAddOnOffers(),
        //全站休假設定讀取失敗時當作沒休假，不讓整個結帳頁載入失敗（下單時 server 會以最新設定再檢查）
        getPublicSiteVacation().catch((error) => {
            console.error('[checkout] 讀取全站休假設定失敗', error)
            return { site: null }
        }),
        //洞洞樂等著寄的實體獎品：下單時會附到這筆訂單，結帳頁先列出來
        listPendingPokePrizes(userId),
        //購物金餘額：只讀登入者自己的
        getStoreCreditBalance(userId),
        //洞洞樂金錢加購以最新設定為準（不沿用頁面載入時的網站設定），站長剛改過價格或上限時結帳頁也會跟著更新
        loadPokeSettings(),
    ])
    const pokeBuy = getPokeBuyOffer({ pokeGameEnabled: pokeSettings.enabled, pokeBuyEnabled: pokeSettings.buyEnabled, pokeBuyPrice: pokeSettings.buyPrice, pokeBuyMaxPerOrder: pokeSettings.buyMaxPerOrder })
    //公開商品已經過 toPublicListing 過濾（拿掉建立者 userId），只是 Prisma 推導的型別跟前端型別寫法不同
    return { listings: listings as unknown as PublicListingSummary[], status, feeTable, addOnOffers, siteVacation: vacation.site, pokePrizes, storeCredit, pokeBuy }
}
