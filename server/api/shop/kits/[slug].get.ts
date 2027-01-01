import { getShopKit } from '@/server/utils/kitShop'

// 公開：單一上架中的數位套件；沒上架或不存在回 404
export default defineEventHandler(async event => await getShopKit(event))
