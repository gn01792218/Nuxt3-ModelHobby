import { mailBrand } from './siteSetting'

// 數位套件通知信的內容（純文字）；寄送在 server/utils/digitalKit.ts

// 去掉換行與控制字元（主旨不會被標頭注入，祝福在信裡維持一段）
function oneLine(text: string): string {
    // eslint-disable-next-line no-control-regex
    return text.replace(/[\u0000-\u001F\u007F]+/g, ' ').trim()
}

// 收到數位套件禮物的通知
export function buildKitGiftMail(kitTitle: string, message: string, context: { giftsUrl: string, brand?: string, campaignTitle?: string }): { subject: string, text: string } {
    const brand = mailBrand(context.brand)
    return {
        subject: oneLine(`【${brand}】您收到一份數位組裝模型禮物：${kitTitle}`),
        text: [
            '您好：',
            '',
            context.campaignTitle
                ? `感謝您參加「${oneLine(context.campaignTitle)}」活動，${brand} 送您一盒數位組裝模型「${oneLine(kitTitle)}」！`
                : `${brand} 送您一盒數位組裝模型「${oneLine(kitTitle)}」！`,
            '打開禮盒後，可以從板件上剪下零件、組裝、上色、貼水貼，完成後還能下載完成圖或分享給朋友看。',
            ...(message ? ['', `祝福：${oneLine(message)}`] : []),
            '',
            `拆禮物：${context.giftsUrl}`,
            '（需要登入收到這封信的帳號）',
            '',
            '此信由系統自動寄出，請勿直接回覆。',
        ].join('\n'),
    }
}
