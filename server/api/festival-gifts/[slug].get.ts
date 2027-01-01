import { getFestivalGiftDetail } from '@/server/utils/festivalGift'

// 公開：節慶禮領取頁（選項與目前能不能領；不快取，套件限量隨領取變動）；停用或不存在回 404
export default defineEventHandler(async event => await getFestivalGiftDetail(event))
