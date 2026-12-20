import { ModelScale } from "~/types/model"
import { ListingStatus, SalesPlatform, type Listing, type ShopeeExportSetting } from "~/types/shop"
import { getListingAvailable, getListingImages, getListingSku, getListingTitle } from "./shopListing"
import { PLATFORM_PRICE_MAX, getPlatformPrice, normalizePlatformPriceRule, validatePlatformPriceRule } from "./platformPrice"

// 蝦皮批次上架範本（賣家中心「我的商品 > 批次工具 > 新增商品」下載的基礎模板）的格式
// 範本第 2 列含賣場專屬資訊，所以不自己產生檔案，一律填進使用者在設定儲存的範本
export const SHOPEE_TEMPLATE_SHEET = '上傳模板'
export const SHOPEE_KEY_ROW = 1 //欄位代碼（例如 ps_product_name|1|0，取 | 前面）
export const SHOPEE_LABEL_ROW = 3 //欄位中文名稱，物流欄位用這列的物流名稱對應
export const SHOPEE_DATA_START_ROW = 7
export const SHOPEE_MAX_ROWS = 2000

export const SHOPEE_NAME_MIN = 10
export const SHOPEE_NAME_MAX = 60
export const SHOPEE_DESCRIPTION_MIN = 3
export const SHOPEE_DESCRIPTION_MAX = 3000
export const SHOPEE_STOCK_MAX = 999999
export const SHOPEE_SKU_MAX = 100
export const SHOPEE_MAX_IMAGES = 9 //主商品圖片 + 商品圖片 1～8
export const SHOPEE_CHANNEL_ON = '開啟'
export const SHOPEE_CHANNEL_OFF = '關閉'
export const SHOPEE_DANGEROUS_GOODS_NO = 'No' //範本「危險物品」下拉選單只接受 Yes/No，模型一律不是危險物品

// 範本的物流欄位（第 3 列名稱），設定頁只能從這裡選
export const SHOPEE_CHANNELS = ['7-ELEVEN', '全家', '蝦皮店到店', '店到家宅配', '蝦皮店到店 - 隔日到貨'] as const
export const SHOPEE_DEFAULT_SETTING: ShopeeExportSetting = {
  categoryId: '101387', //愛好與收藏品/收藏品/組裝模型
  channels: ['7-ELEVEN', '全家', '蝦皮店到店'],
  priceRule: null,
}

// 要填的欄位代碼；其餘欄位（規格、重量、尺寸、備貨天數等）留空；商品屬性（例如限制級商品）不在基礎模板內，要到蝦皮補
export const SHOPEE_COLUMNS = {
  category: 'ps_category',
  name: 'ps_product_name',
  description: 'ps_product_description',
  parentSku: 'ps_sku_parent_short',
  dangerousGoods: 'ps_dangerous_goods',
  price: 'ps_price',
  stock: 'ps_stock',
  cover: 'ps_item_cover_image',
} as const
export const SHOPEE_IMAGE_COLUMNS = Array.from({ length: SHOPEE_MAX_IMAGES - 1 }, (_, index) => `ps_item_image_${index + 1}`)
const SHOPEE_CHANNEL_KEY_PREFIX = 'channel_id.'
const REQUIRED_KEYS = [...Object.values(SHOPEE_COLUMNS), ...SHOPEE_IMAGE_COLUMNS]

// 從任意輸入（表單、request body）取出設定；沒設定過時用預設值，物流只保留範本有的名稱
// 加價規則可用 priceRule 物件（表單、request body）或 DB 的 priceRuleMode/priceRuleValue 欄位傳入
export function normalizeShopeeExportSetting(input?: {
  categoryId?: unknown
  channels?: unknown
  priceRule?: { mode?: unknown, value?: unknown } | null
  priceRuleMode?: unknown
  priceRuleValue?: unknown
} | null): ShopeeExportSetting {
  if (!input) return { ...SHOPEE_DEFAULT_SETTING, channels: [...SHOPEE_DEFAULT_SETTING.channels] }
  const categoryId = typeof input.categoryId === 'string' ? input.categoryId.trim() : ''
  const channels = Array.isArray(input.channels)
    ? SHOPEE_CHANNELS.filter(channel => (input.channels as unknown[]).includes(channel))
    : []
  const priceRule = 'priceRule' in input
    ? normalizePlatformPriceRule(input.priceRule?.mode, input.priceRule?.value)
    : normalizePlatformPriceRule(input.priceRuleMode, input.priceRuleValue)
  return { categoryId, channels, priceRule }
}

// 設定轉成 DB 欄位（加價規則拆成 priceRuleMode/priceRuleValue，不加價時 mode 為空字串）
export function toShopeeExportSettingData(setting: ShopeeExportSetting) {
  return {
    categoryId: setting.categoryId,
    channels: setting.channels,
    priceRuleMode: setting.priceRule?.mode ?? '',
    priceRuleValue: setting.priceRule?.value ?? 0,
  }
}

// 儲存前檢查，回傳錯誤訊息，合法時回傳 null
export function validateShopeeExportSetting(setting: ShopeeExportSetting): string | null {
  if (setting.categoryId && !/^\d{1,10}$/.test(setting.categoryId)) return '分類代碼只能是數字（留空代表讓蝦皮推薦分類）'
  if (!setting.channels.length) return '至少要開啟一種物流（蝦皮規定每個商品至少一種配送方式）'
  return validatePlatformPriceRule(setting.priceRule)
}

// 蝦皮的字數以字元計，emoji 等也算一個字
export function countShopeeChars(text: string): number {
  return [...text].length
}

const HTML_ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" }

// 富文本描述（已經過 sanitizeDescriptionHtml）轉純文字：段落/換行/清單轉成換行，圖片與其他標籤拿掉
export function htmlToPlainText(html?: string | null): string {
  if (!html) return ''
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li[^>]*>/gi, '・')
    .replace(/<\/(p|div|li|h[1-6]|blockquote|ul|ol)>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&(#39|[a-z]+);/gi, (entity, name: string) => HTML_ENTITIES[name.toLowerCase()] ?? entity)
    .split('\n')
    .map(line => line.trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

// 商品描述：只放上架描述轉成的純文字，不另外附加模型資訊；超過字數上限時截短
export function buildShopeeDescription(listing: Pick<Listing, 'description'>): { text: string, truncated: boolean } {
  const body = htmlToPlainText(listing.description)
  const truncated = countShopeeChars(body) > SHOPEE_DESCRIPTION_MAX
  return { text: truncated ? [...body].slice(0, SHOPEE_DESCRIPTION_MAX).join('').trimEnd() : body, truncated }
}

// 商品名稱：本站標題結尾加上比例（1:72 寫成 1/72）；無比例、沒填比例或標題已含該比例（任一寫法）時不加
export function getShopeeTitle(listing: Pick<Listing, 'title' | 'model'>): string {
  const title = getListingTitle(listing)
  const scale = listing.model.scale
  if (!scale || scale === ModelScale.S0) return title
  const slashScale = scale.replace(':', '/')
  if (title.includes(scale) || title.includes(slashScale)) return title
  return `${title} ${slashScale}`
}

// 主商品貨號：與本站商品貨號相同，之後對回本站商品
export function getShopeeParentSku(listing: Pick<Listing, 'id'>): string {
  return getListingSku(listing)
}

export declare interface ShopeeExportRow {
  listingId: number
  values: Record<string, string | number> //key 為欄位代碼
}
export declare interface ShopeeExportIssue {
  listingId: number
  title: string
  message: string
}
export declare interface ShopeeExportPlan {
  rows: ShopeeExportRow[]
  skipped: ShopeeExportIssue[] //不匯出
  warnings: ShopeeExportIssue[] //照樣匯出，提醒到蝦皮補
}

type ExportListing = Pick<Listing, 'id' | 'title' | 'model' | 'description' | 'price' | 'shopeePrice' | 'quantity' | 'reserved' | 'purchaseInfo' | 'imgs' | 'alsoOnShopee' | 'status'>

// 圖片 DB 路徑轉公開網址：實拍照/完成照與模型主圖存在不同 bucket，由呼叫端各自提供
export declare interface ShopeeImageUrlResolver {
  finishImage: (img: string) => string
  mainImage: (img: string) => string
}

// 商品圖片照 getListingImages 規則（實拍照 → 完成照）最多 SHOPEE_MAX_IMAGES 張，都沒有時退回模型主圖
export function getShopeeImageUrls(listing: Pick<Listing, 'imgs' | 'purchaseInfo' | 'model'>, urls: ShopeeImageUrlResolver): string[] {
  const images = getListingImages(listing).slice(0, SHOPEE_MAX_IMAGES).map(urls.finishImage).filter(Boolean)
  if (images.length) return images
  const mainImage = listing.model.main_img ? urls.mainImage(listing.model.main_img) : ''
  return mainImage ? [mainImage] : []
}

// 把勾選的商品轉成要寫進範本的列：售價用 getPlatformPrice 算出的蝦皮售價；不符合蝦皮規則的略過並附原因；圖片用 getShopeeImageUrls 轉成公開網址
// 蝦皮規定不同商品的主圖片不能重複，同一份匯出中主圖片重複時第二筆起主圖片留空
export function buildShopeeExportPlan(
  listings: ExportListing[],
  setting: ShopeeExportSetting,
  urls: ShopeeImageUrlResolver,
): ShopeeExportPlan {
  const plan: ShopeeExportPlan = { rows: [], skipped: [], warnings: [] }
  const usedCovers = new Set<string>()

  for (const listing of listings) {
    const title = getShopeeTitle(listing)
    const issue = (message: string) => ({ listingId: listing.id, title, message })
    const nameLength = countShopeeChars(title)
    const description = buildShopeeDescription(listing)
    const stock = getListingAvailable(listing)
    const price = getPlatformPrice(listing, SalesPlatform.蝦皮, setting.priceRule)

    const skipReason = !listing.alsoOnShopee ? '沒有勾選「同時掛蝦皮」'
      : nameLength < SHOPEE_NAME_MIN || nameLength > SHOPEE_NAME_MAX ? `商品名稱需 ${SHOPEE_NAME_MIN}～${SHOPEE_NAME_MAX} 字（含結尾比例，目前 ${nameLength} 字），請先編輯商品標題`
      : countShopeeChars(description.text) < SHOPEE_DESCRIPTION_MIN ? `商品描述至少 ${SHOPEE_DESCRIPTION_MIN} 字，請先填寫描述`
      : price < 1 || price > PLATFORM_PRICE_MAX ? `蝦皮售價需介於 1～${PLATFORM_PRICE_MAX.toLocaleString('en-US')} 元`
      : stock <= 0 ? '可買數量為 0'
      : null
    if (skipReason) {
      plan.skipped.push(issue(skipReason))
      continue
    }

    if (listing.status !== ListingStatus.上架中) plan.warnings.push(issue(`本站狀態為${ListingStatus[listing.status]}`))
    if (typeof listing.shopeePrice !== 'number' && !setting.priceRule) plan.warnings.push(issue('沒有填蝦皮售價也沒有設定加價規則，以本站售價匯出'))
    if (description.truncated) plan.warnings.push(issue(`商品描述超過 ${SHOPEE_DESCRIPTION_MAX} 字，已截短`))

    const [cover, ...others] = getShopeeImageUrls(listing, urls)
    if (!cover) plan.warnings.push(issue('沒有商品圖片，請上傳後到蝦皮「尚未刊登」補上主商品圖片'))
    const coverDuplicated = !!cover && usedCovers.has(cover)
    if (coverDuplicated) plan.warnings.push(issue('主商品圖片與其他商品重複，已留空，請到蝦皮「尚未刊登」補上'))
    if (cover) usedCovers.add(cover)

    const values: Record<string, string | number> = {
      [SHOPEE_COLUMNS.name]: title,
      [SHOPEE_COLUMNS.description]: description.text,
      [SHOPEE_COLUMNS.parentSku]: getShopeeParentSku(listing),
      [SHOPEE_COLUMNS.dangerousGoods]: SHOPEE_DANGEROUS_GOODS_NO,
      [SHOPEE_COLUMNS.price]: price,
      [SHOPEE_COLUMNS.stock]: Math.min(stock, SHOPEE_STOCK_MAX),
    }
    if (setting.categoryId) values[SHOPEE_COLUMNS.category] = setting.categoryId
    if (cover && !coverDuplicated) values[SHOPEE_COLUMNS.cover] = cover
    others.forEach((url, index) => { values[SHOPEE_IMAGE_COLUMNS[index]] = url })
    plan.rows.push({ listingId: listing.id, values })
  }
  return plan
}

export declare interface ShopeeTemplateColumns {
  columns: Record<string, number> //欄位代碼 → 欄位序號（從 1 開始）
  channels: { label: string, column: number }[] //範本裡的物流欄位
}

// 從範本第 1 列（欄位代碼）與第 3 列（中文名稱）找出要填的欄位；缺欄位代表不是蝦皮基礎模板或格式已改版，回傳錯誤訊息
// keys/labels 的索引即欄位序號（索引 0 不用，與 exceljs 的 row.values 相同）
export function resolveShopeeTemplateColumns(keys: unknown[], labels: unknown[]): ShopeeTemplateColumns | string {
  const columns: Record<string, number> = {}
  const channels: ShopeeTemplateColumns['channels'] = []
  keys.forEach((raw, column) => {
    if (typeof raw !== 'string') return
    const key = raw.split('|')[0].trim()
    if (key.startsWith(SHOPEE_CHANNEL_KEY_PREFIX)) {
      const label = labels[column]
      if (typeof label === 'string' && label.trim()) channels.push({ label: label.trim(), column })
    }
    else if (key && !(key in columns)) columns[key] = column
  })
  const missing = REQUIRED_KEYS.filter(key => !(key in columns))
  if (missing.length) return `範本缺少欄位（${missing.join('、')}），請重新從蝦皮賣家中心下載基礎模板`
  if (!channels.length) return '範本沒有物流欄位，請重新從蝦皮賣家中心下載基礎模板'
  return { columns, channels }
}

// 物流欄位要填的值：設定裡有開的填開啟，其他填關閉；範本沒有任何設定開啟的物流時回傳錯誤訊息
export function getShopeeChannelValues(channels: ShopeeTemplateColumns['channels'], enabled: string[]): Record<number, string> | string {
  if (!channels.some(channel => enabled.includes(channel.label))) {
    return `範本的物流（${channels.map(channel => channel.label).join('、')}）都不在匯出設定開啟的物流中，請到「蝦皮匯出設定」調整`
  }
  return Object.fromEntries(channels.map(channel => [channel.column, enabled.includes(channel.label) ? SHOPEE_CHANNEL_ON : SHOPEE_CHANNEL_OFF]))
}
