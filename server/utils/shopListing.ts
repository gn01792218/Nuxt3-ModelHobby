import type { ListingFormRequest } from '~/types/shop'
import { isBlankRichText, sanitizeDescriptionHtml } from '~/utils/sanitizeDescriptionHtml'

// 商品 API 回傳的關聯資料：購買紀錄只給狀態與件數，不外流進價等成本資訊
export const listingInclude = {
    model: {
        select: {
            id: true,
            name_zh: true,
            name_en: true,
            display_name: true,
            brand: true,
            scale: true,
            type: true,
            theme: true,
            main_img: true,
            finish_infos: { select: { id: true, gallery: true, finished_date: true } },
        },
    },
    //購買紀錄對應的完成資訊（一對一）：商品沒有實拍照時用它的完成照，不用模型的其他完成作品
    purchaseInfo: { select: { id: true, status: true, amount: true, finishInfo: { select: { id: true, gallery: true } } } },
} as const

// 前端傳來的上架表單轉成正確型別，富文本描述存檔前清洗
export function parseListingBody(body: any): ListingFormRequest {
    return {
        purchaseInfoId: Number(body?.purchaseInfoId),
        title: typeof body?.title === 'string' && body.title.trim() ? body.title.trim() : null,
        price: Number(body?.price),
        quantity: Number(body?.quantity),
        description: body?.description ? sanitizeDescriptionHtml(body.description) : null,
        imgs: Array.isArray(body?.imgs) ? body.imgs.filter((img: unknown) => typeof img === 'string') : [],
        meetupOnly: Boolean(body?.meetupOnly),
        alsoOnShopee: Boolean(body?.alsoOnShopee),
        status: Number(body?.status),
    }
}

// 常用訊息範本：標題與內容都必填，內容存檔前清洗
export function parseListingTemplateBody(body: any) {
    const title = typeof body?.title === 'string' ? body.title.trim() : ''
    const content = body?.content ? sanitizeDescriptionHtml(body.content) : ''
    if (!title) throw createError({ statusCode: 400, message: '請輸入範本名稱' })
    if (isBlankRichText(content)) throw createError({ statusCode: 400, message: '請輸入範本內容' })
    return { title, content }
}
