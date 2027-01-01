import { listShopKits } from '@/server/utils/kitShop'

// 公開：商店上架中的數位套件（售價、說明、是否售完），不含剩下幾盒與零件內容
export default defineEventHandler(async () => await listShopKits())
