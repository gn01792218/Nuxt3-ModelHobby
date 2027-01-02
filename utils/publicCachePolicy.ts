import { parsePositiveInt } from './parsePositiveInt'

// 哪些請求會影響公開資料、成功後要清掉公開快取（server/utils/publicCache.ts）
// 模型/完成資訊/尺寸/購買紀錄、商品與商店設定（影響售價與上架狀態）、收藏（影響收藏數）、模型選項（篩選清單，改名也會改到模型）、作者頻道（名稱出現在所有作品卡片，代稱改了舊網址的快取也要清）；新的寫入 API 放在這些路徑底下就會自動清除
const INVALIDATING_PATH_PREFIXES = ['/api/myModels', '/api/shop', '/api/favorites', '/api/model-options', '/api/creators']
// 上述路徑底下確定與公開資料無關的寫入（只有站長自己用的檔案與設定、結帳的優惠試算、頻道圖片的上傳與清除），不清快取；訂單（/api/shop/orders、/api/shop/admin/orders）會改到商品保留數量，要清
// 優惠券管理（/api/shop/coupons）會改到前台宣傳的活動，要清
const NON_PUBLIC_PATH_PREFIXES = ['/api/shop/shopee-export-template', '/api/shop/payment-accounts', '/api/shop/coupon-quote', '/api/creators/image']
const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])
// 收藏是一般會員就能寫入的 API：只清模型清單與該模型的快取，不清商品、優惠、運費等其他快取，避免會員連續按收藏就讓全站快取失效
const FAVORITES_PATH_PATTERN = /^\/api\/favorites\/([^/]+)$/
// 網站設定只影響自己的快取（key 與 server/utils/siteSetting.ts 的 SITE_SETTINGS_CACHE_KEY 相同）；上傳/刪除圖片本身不改公開資料，不清
const SITE_SETTINGS_PATH = '/api/site-settings'
const SITE_SETTINGS_IMAGE_PATH = '/api/site-settings/image'
// 數位套件管理（送禮、收回、限量與販售設定）會改到套件剩下的盒數與商店的數位套件，送完的套件前台不再宣傳買就送、節慶禮送完不再顯示、商店標示售完：只清這三個快取（商店的 key 與 server/utils/kitShop.ts 的 SHOP_KITS_CACHE_KEY 相同）
const DIGITAL_KIT_ADMIN_PATH = '/api/admin/digital-kits'
const KIT_CACHE_KEYS = ['kit-promotions', 'festival-gifts', 'shop-kits']
// 會員用模幣兌換數位套件：會改到剩下的盒數，只清數位套件的三個快取（同上），不讓會員的兌換清掉全站快取
const KIT_COIN_REDEEM_PATH_PATTERN = /^\/api\/shop\/kits\/[^/]+\/coin-redeem$/
// 節慶禮管理只影響首頁與商店的節慶禮橫幅（key 與 server/utils/festivalGift.ts 的 FESTIVAL_GIFTS_CACHE_KEY 相同）；會員領取只在領走最後一盒時由領取流程自己清
const FESTIVAL_GIFT_ADMIN_PATH = '/api/admin/festival-gifts'
// 洞洞樂的開放設定存在網站設定那一筆（主選單入口、結帳提示都讀網站設定），只清網站設定的快取；盤面的快取由洞洞樂流程自己清（server/utils/pokeGame.ts 的 notifyPokeBoardChanged）
const POKE_SETTINGS_PATH = '/api/admin/poke/settings'

function matchesPrefix(path: string, prefix: string): boolean {
  return path === prefix || path.startsWith(`${prefix}/`)
}

// 寫入成功後要清的公開快取：'all' 全部清、字串陣列只清這些 key（與 getCachedPublicData 用的 key 相同）、null 不清
export function getPublicCacheKeysToClear(method: string, path: string): 'all' | string[] | null {
  if (!WRITE_METHODS.has(method.toUpperCase())) return null
  const cleanPath = path.split('?')[0]
  if (cleanPath === SITE_SETTINGS_IMAGE_PATH) return null
  if (cleanPath === SITE_SETTINGS_PATH || cleanPath === POKE_SETTINGS_PATH) return ['site-settings']
  if (matchesPrefix(cleanPath, DIGITAL_KIT_ADMIN_PATH) || KIT_COIN_REDEEM_PATH_PATTERN.test(cleanPath)) return [...KIT_CACHE_KEYS]
  if (matchesPrefix(cleanPath, FESTIVAL_GIFT_ADMIN_PATH)) return ['festival-gifts']
  if (NON_PUBLIC_PATH_PREFIXES.some(prefix => matchesPrefix(cleanPath, prefix))) return null
  if (!INVALIDATING_PATH_PREFIXES.some(prefix => matchesPrefix(cleanPath, prefix))) return null
  const favorite = FAVORITES_PATH_PATTERN.exec(cleanPath)
  if (favorite) {
    const modelId = parsePositiveInt(favorite[1])
    return modelId ? ['models', `model:${modelId}`] : null
  }
  return 'all'
}

export function isPublicDataWrite(method: string, path: string): boolean {
  return getPublicCacheKeysToClear(method, path) !== null
}
