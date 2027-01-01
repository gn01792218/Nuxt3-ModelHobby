import { getPublicFestivalGiftBanners } from '@/server/utils/festivalGift'

// 公開：進行中的節慶禮（首頁與商店橫幅用，走公開快取，只回活動名稱、說明、期間與套件封繪）
export default defineEventHandler(async () => await getPublicFestivalGiftBanners())
