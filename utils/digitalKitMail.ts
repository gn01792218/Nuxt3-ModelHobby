import { mailBrand } from './siteSetting'
import { escapeHtml } from './escapeHtml'

// 數位套件通知信的內容（純文字＋附產品封繪的 HTML 版，內容相同）；寄送在 server/utils/digitalKit.ts、server/utils/kitCampaign.ts

// 去掉換行與控制字元（主旨不會被標頭注入，祝福在信裡維持一段）
function oneLine(text: string): string {
    // eslint-disable-next-line no-control-regex
    return text.replace(/[\u0000-\u001F\u007F]+/g, ' ').trim()
}

// 收到數位套件禮物的通知（orderNo 有值代表是買家自己購買、確認入帳後派發的；coinRedeemed 代表會員自己用模幣兌換的）；boxArtUrl 是封繪小圖的完整網址（getKitBoxArtMailUrl 接上網站網址），HTML 版放在信件最上方、點了到我的禮物
// HTML 版的文字一律經 escapeHtml，套件名稱、活動名稱、祝福只會當純文字顯示
export function buildKitGiftMail(
    kitTitle: string,
    message: string,
    context: { giftsUrl: string, brand?: string, campaignTitle?: string, count?: number, boxArtUrl?: string, orderNo?: string, coinRedeemed?: boolean },
): { subject: string, text: string, html: string } {
    const brand = mailBrand(context.brand)
    const boxes = context.count && context.count > 1 ? ` ${context.count} 盒` : '一盒'
    const title = oneLine(kitTitle)
    const intro = context.orderNo
        ? `感謝您的購買（訂單 ${oneLine(context.orderNo)}），您購買的${boxes}數位組裝模型「${title}」已派發到您的帳號！`
        : context.coinRedeemed
        ? `您用模幣兌換的${boxes}數位組裝模型「${title}」已派發到您的帳號！`
        : context.campaignTitle
        ? `感謝您參加「${oneLine(context.campaignTitle)}」活動，${brand} 送您${boxes}數位組裝模型「${title}」！`
        : `${brand} 送您一盒數位組裝模型「${title}」！`
    const howTo = '打開禮盒後，可以從板件上剪下零件、組裝、上色、貼水貼，完成後還能下載完成圖或分享給朋友看。'
    const blessing = message ? `祝福：${oneLine(message)}` : ''
    const footer = '此信由系統自動寄出，請勿直接回覆。'
    const url = escapeHtml(context.giftsUrl)
    return {
        subject: oneLine(context.orderNo ? `【${brand}】您購買的數位組裝模型已派發：${kitTitle}` : context.coinRedeemed ? `【${brand}】您兌換的數位組裝模型已派發：${kitTitle}` : `【${brand}】您收到一份數位組裝模型禮物：${kitTitle}`),
        text: [
            '您好：',
            '',
            intro,
            howTo,
            ...(blessing ? ['', blessing] : []),
            '',
            `拆禮物：${context.giftsUrl}`,
            '（需要登入收到這封信的帳號）',
            '',
            footer,
        ].join('\n'),
        html: [
            '<div style="max-width:600px;margin:0 auto;font-family:sans-serif;font-size:15px;line-height:1.7;color:#1f2937">',
            context.boxArtUrl
                ? `<a href="${url}"><img src="${escapeHtml(context.boxArtUrl)}" alt="${escapeHtml(`${title} 產品封繪`)}" width="600" style="display:block;width:100%;max-width:600px;height:auto;border-radius:12px;border:0"></a>`
                : '',
            '<p>您好：</p>',
            `<p><strong>${escapeHtml(intro)}</strong><br>${escapeHtml(howTo)}</p>`,
            blessing ? `<p style="padding:12px 16px;background:#f3f4f6;border-radius:8px">${escapeHtml(blessing)}</p>` : '',
            `<p><a href="${url}" style="display:inline-block;padding:10px 24px;background:#be185d;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:bold">拆禮物</a></p>`,
            `<p style="font-size:13px;color:#4b5563">需要登入收到這封信的帳號；按鈕無法點選時請開啟：${url}</p>`,
            `<p style="font-size:13px;color:#4b5563">${escapeHtml(footer)}</p>`,
            '</div>',
        ].join(''),
    }
}
