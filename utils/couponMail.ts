import type { CouponSummary } from "~/types/coupon"
import { COUPON_REFUND_NOTICE, isCoinOnlyCoupon } from "./coupon"
import { formatCoins } from "./coin"
import { formatOrderTime } from "./order"
import { mailBrand } from "./siteSetting"

// 優惠券通知信的內容（純文字）；寄送在 server/utils/couponAdmin.ts

// 主旨與內文都去掉換行與控制字元（站長填的券名稱不會造成標頭注入）
function oneLine(text: string): string {
    // eslint-disable-next-line no-control-regex
    return text.replace(/[\u0000-\u001F\u007F]+/g, ' ').trim()
}

// 收到會員專屬券的通知；只送模幣的券發放時已入帳，改寄模幣入帳通知
export function buildCouponGrantedMail(coupon: CouponSummary, context: { myCouponsUrl: string, shopUrl: string, brand?: string }): { subject: string, text: string } {
    if (isCoinOnlyCoupon(coupon)) return buildCoinGrantedMail(coupon, context)
    const period = coupon.endsAt ? `使用期限：${formatOrderTime(coupon.endsAt)} 前` : '使用期限：不限'
    return {
        subject: oneLine(`【${mailBrand(context.brand)}】您收到一張專屬優惠券：${coupon.title}`),
        text: [
            '您好：',
            '',
            '感謝您的支持，送您一張專屬優惠券，結帳時就能選用。',
            '',
            `優惠券：${oneLine(coupon.title)}`,
            `優惠內容：${coupon.ruleText}`,
            ...(coupon.description ? [`說明：${oneLine(coupon.description)}`] : []),
            ...coupon.conditions.map(condition => `・${oneLine(condition)}`),
            ...(coupon.startsAt ? [`開始時間：${formatOrderTime(coupon.startsAt)}`] : []),
            period,
            '',
            COUPON_REFUND_NOTICE,
            `優惠券與模幣：${context.myCouponsUrl}`,
            `去逛逛：${context.shopUrl}`,
            '',
            '此信由系統自動寄出，請勿直接回覆。',
        ].join('\n'),
    }
}

// 只送模幣的會員專屬券：發放時已存入帳戶，信裡說明枚數與到哪裡查看
function buildCoinGrantedMail(coupon: CouponSummary, context: { myCouponsUrl: string, shopUrl: string, brand?: string }): { subject: string, text: string } {
    const coins = formatCoins(coupon.coinBonus)
    return {
        subject: oneLine(`【${mailBrand(context.brand)}】送您 ${coins}：${coupon.title}`),
        text: [
            '您好：',
            '',
            `感謝您的支持，已將 ${coins}存入您的帳戶，結帳時可以折抵，也能兌換數位套件。`,
            '',
            `活動：${oneLine(coupon.title)}`,
            ...(coupon.description ? [`說明：${oneLine(coupon.description)}`] : []),
            '',
            `查看模幣餘額：${context.myCouponsUrl}`,
            `去逛逛：${context.shopUrl}`,
            '',
            '此信由系統自動寄出，請勿直接回覆。',
        ].join('\n'),
    }
}
