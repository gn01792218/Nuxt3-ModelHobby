import { createHash } from 'node:crypto'
import { Prisma } from '@prisma/client'
import { prisma } from '@/server/utils/prisma'
import { PAID_ORDER_STATUSES } from '~/utils/order'
import {
  getListingStatsLink,
  CART_ADD_KIND,
  isCustomSource,
  MAX_DAILY_CUSTOM_SOURCES,
  getSourceLabel,
  fillDailySeries,
  getPreviousRange,
  getTaipeiDateKey,
  PAGE_TYPE_LABELS,
  parsePageKey,
  shiftDateKey,
  TOP_ITEM_LIMIT,
  type classifyPagePath,
  type DailyViewStat,
  type ItemStatKind,
  type ViewItem,
  type ViewItemKind,
} from '~/utils/pageView'

// 瀏覽統計的資料庫存取（規則見 docs/analytics.md）

// 單項計次前確認對象存在的資料表：只從白名單取，不把使用者輸入拼進 SQL
const ITEM_TABLE_SQL: Record<ViewItemKind, Prisma.Sql> = {
  listing: Prisma.sql`"Listing"`,
  model: Prisma.sql`"MyModel"`,
}

// 去重用的訪客雜湊：混入日期，同一個訪客隔天就是不同的值，無法跨日串連瀏覽紀錄
function hashVisitor(day: string, visitorId: string): string {
  return createHash('sha256').update(`${day}:${visitorId}`).digest('hex').slice(0, 32)
}

function toDateKey(date: Date): string {
  return date.toISOString().slice(0, 10)
}
// 台灣時間某天 00:00 的時間點（訂單建立時間的期間比對用）
function taipeiDayStart(day: string): Date {
  return new Date(`${day}T00:00:00+08:00`)
}
function dayDate(day: string): Date {
  return new Date(`${day}T00:00:00Z`)
}

// 刪掉前一天以前的去重紀錄（每次計次都順便做，有索引、沒有資料可刪時很快）
function cleanupCte(day: string) {
  return Prisma.sql`cleanup AS (DELETE FROM "ViewDedupe" WHERE "day" < ${day}::date)`
}

// 單項計次的 CTE（接在其他 CTE 後面，開頭帶逗號）：對象存在、且這個訪客當天第一次 → 該項當天次數 +1
function itemCtes(name: string, day: string, visitorHash: string, kind: ItemStatKind, table: Prisma.Sql, id: number) {
  const ok = Prisma.raw(`${name}_ok`)
  const fresh = Prisma.raw(`${name}_new`)
  const count = Prisma.raw(`${name}_count`)
  return Prisma.sql`,
    ${ok} AS (SELECT 1 FROM ${table} WHERE "id" = ${id}),
    ${fresh} AS (
      INSERT INTO "ViewDedupe" ("day", "visitorHash", "key")
      SELECT ${day}::date, ${visitorHash}, ${`${kind}:${id}`} FROM ${ok}
      ON CONFLICT DO NOTHING RETURNING 1
    ),
    ${count} AS (
      INSERT INTO "ItemViewDaily" ("day", "kind", "itemId", "views")
      SELECT ${day}::date, ${kind}, ${id}, 1 FROM ${fresh}
      ON CONFLICT ("day", "kind", "itemId") DO UPDATE SET "views" = "ItemViewDaily"."views" + 1
    )`
}

// 記錄一次頁面瀏覽：一個 SQL 指令完成（連線池模式下每次查詢都要多趟往返）
// 全站瀏覽 +1、當天第一次來的訪客 +1、頁面類型 +1（創作者頻道換成頻道 id，查不到算其他）→ 有對應商品/作品時單項計次 → 帶來源時到訪 +1
export async function recordPageView(visitorId: string, item: ViewItem | null, page: ReturnType<typeof classifyPagePath>, source: string | null = null, now = new Date()) {
  const day = getTaipeiDateKey(now)
  const visitorHash = hashVisitor(day, visitorId)
  const pageKeySql = page.creatorSlug
    ? Prisma.sql`COALESCE((SELECT 'creator:' || "id" FROM "Creator" WHERE "slug" = ${page.creatorSlug}), 'other')`
    : Prisma.sql`${page.type}::text`
  const itemSql = item ? itemCtes('item', day, visitorHash, item.kind, ITEM_TABLE_SQL[item.kind], item.id) : Prisma.empty
  //從外部進來的第一頁另計一次到訪來源
  //清單外的網站與標記當天已有 MAX_DAILY_CUSTOM_SOURCES 種時，新的一律併入 other（已記過的照常累加）
  const sourceKeySql = source && isCustomSource(source)
    ? Prisma.sql`CASE
        WHEN EXISTS (SELECT 1 FROM "SourceVisitDaily" WHERE "day" = ${day}::date AND "source" = ${source}) THEN ${source}
        WHEN (SELECT COUNT(*) FROM "SourceVisitDaily" WHERE "day" = ${day}::date AND ("source" LIKE 'site:%' OR "source" LIKE 'utm:%')) < ${MAX_DAILY_CUSTOM_SOURCES} THEN ${source}
        ELSE 'other' END`
    : Prisma.sql`${source}::text`
  const sourceSql = source
    ? Prisma.sql`,
      source_count AS (
        INSERT INTO "SourceVisitDaily" ("day", "source", "visits") SELECT ${day}::date, ${sourceKeySql}, 1
        ON CONFLICT ("day", "source") DO UPDATE SET "visits" = "SourceVisitDaily"."visits" + 1
      )`
    : Prisma.empty
  await prisma.$executeRaw`
    WITH ${cleanupCte(day)},
    site_new AS (
      INSERT INTO "ViewDedupe" ("day", "visitorHash", "key") VALUES (${day}::date, ${visitorHash}, 'site')
      ON CONFLICT DO NOTHING RETURNING 1
    ),
    site_count AS (
      INSERT INTO "SiteViewDaily" ("day", "views", "visitors")
      SELECT ${day}::date, 1, COUNT(*)::int FROM site_new
      ON CONFLICT ("day") DO UPDATE SET "views" = "SiteViewDaily"."views" + 1, "visitors" = "SiteViewDaily"."visitors" + EXCLUDED."visitors"
    ),
    page_count AS (
      INSERT INTO "PageViewDaily" ("day", "page", "views")
      SELECT ${day}::date, ${pageKeySql}, 1
      ON CONFLICT ("day", "page") DO UPDATE SET "views" = "PageViewDaily"."views" + 1
    )${itemSql}${sourceSql}
    SELECT 1`
}

// 記錄一次加入購物車（商品存在、這個訪客當天第一次加這件才算）
export async function recordCartAdd(visitorId: string, listingId: number, now = new Date()) {
  const day = getTaipeiDateKey(now)
  const visitorHash = hashVisitor(day, visitorId)
  await prisma.$executeRaw`
    WITH ${cleanupCte(day)}${itemCtes('cart', day, visitorHash, CART_ADD_KIND, ITEM_TABLE_SQL.listing, listingId)}
    SELECT 1`
}

export interface ViewSummary {
  today: { views: number, visitors: number }
  yesterday: { views: number, visitors: number }
  totalViews: number
  since: string | null // 開始統計的日期
  daily: DailyViewStat[]
  previous: { views: number, visitors: number } // 前一段同長度期間的合計（訪客為每日訪客加總）
}

// 後台統計摘要：今天、昨天、累計、最近 days 天的每日數字（沒有資料的日子補 0），以及前一段同長度期間的合計
export async function getViewSummary(days: number, now = new Date()): Promise<ViewSummary> {
  const today = getTaipeiDateKey(now)
  const previousRange = getPreviousRange(today, days)
  const [rows, total, first, previous] = await prisma.$transaction([
    prisma.siteViewDaily.findMany({ where: { day: { gte: dayDate(shiftDateKey(today, 1 - days)) } }, orderBy: { day: 'asc' } }),
    prisma.siteViewDaily.aggregate({ _sum: { views: true } }),
    prisma.siteViewDaily.findFirst({ orderBy: { day: 'asc' }, select: { day: true } }),
    prisma.siteViewDaily.aggregate({
      where: { day: { gte: dayDate(previousRange.start), lte: dayDate(previousRange.end) } },
      _sum: { views: true, visitors: true },
    }),
  ])
  const daily = fillDailySeries(rows.map(row => ({ day: toDateKey(row.day), views: row.views, visitors: row.visitors })), today, days)
  const pick = (row: DailyViewStat | undefined) => ({ views: row?.views ?? 0, visitors: row?.visitors ?? 0 })
  return {
    today: pick(daily[daily.length - 1]),
    yesterday: pick(daily[daily.length - 2]),
    totalViews: total._sum.views ?? 0,
    since: first ? toDateKey(first.day) : null,
    daily,
    previous: { views: previous._sum.views ?? 0, visitors: previous._sum.visitors ?? 0 },
  }
}

// 期間條件（rangeDays 為 0 代表全部）與前一段同長度期間的條件
function rangeWhere(rangeDays: number, now: Date) {
  if (!rangeDays) return {}
  return { day: { gte: dayDate(shiftDateKey(getTaipeiDateKey(now), 1 - rangeDays)) } }
}
function previousRangeWhere(rangeDays: number, now: Date) {
  const { start, end } = getPreviousRange(getTaipeiDateKey(now), rangeDays)
  return { day: { gte: dayDate(start), lte: dayDate(end) } }
}

// 排行縮圖：給 ModelCoverImage 用的模型欄位，src 為優先顯示的圖（商品實拍照或對應完成照）
export interface RankCover {
  model: { name_zh: string, display_name: string | null, main_img: string | null, finish_infos: { gallery: string[] }[] }
  src: string | null
  finishFallback: boolean
}
export interface TopViewItem {
  id: number
  name: string
  views: number
  previousViews: number | null // 前一段同長度期間的次數；期間為全部時為 null
  cover?: RankCover
  link?: string
}

const coverModelSelect = { name_zh: true, display_name: true, main_img: true, finish_infos: { select: { gallery: true } } } as const

type GroupedViews = { itemId: number, _sum?: { views: number | null } | null }
function sumMap(rows: GroupedViews[]): Map<number, number> {
  return new Map(rows.map(row => [row.itemId, row._sum?.views ?? 0]))
}
function groupItems(kind: ItemStatKind, where: object, extra: object = {}) {
  return prisma.itemViewDaily.groupBy({ by: ['itemId'], where: { ...where, kind }, _sum: { views: true }, orderBy: { itemId: 'asc' }, ...extra })
}

// 熱門排行：期間內瀏覽次數最多的頁面類型、商品與作品（rangeDays 為 0 代表全部）；已刪除、查不到名稱的商品與作品不列出
export async function getTopViewItems(rangeDays: number, now = new Date()): Promise<{ pages: TopViewItem[], listings: TopViewItem[], models: TopViewItem[] }> {
  const where = rangeWhere(rangeDays, now)
  // 多抓幾筆，扣掉已刪除的項目後仍能湊滿名次
  const take = TOP_ITEM_LIMIT + 5
  const topOptions = { orderBy: { _sum: { views: 'desc' } }, take } as const
  const [listingRows, modelRows, pageRows] = await prisma.$transaction([
    prisma.itemViewDaily.groupBy({ by: ['itemId'], where: { ...where, kind: 'listing' }, _sum: { views: true }, ...topOptions }),
    prisma.itemViewDaily.groupBy({ by: ['itemId'], where: { ...where, kind: 'model' }, _sum: { views: true }, ...topOptions }),
    prisma.pageViewDaily.groupBy({ by: ['page'], where, _sum: { views: true }, orderBy: { page: 'asc' } }),
  ])
  const listingIds = listingRows.map(row => row.itemId)
  const modelIds = modelRows.map(row => row.itemId)
  const previousWhere = rangeDays ? previousRangeWhere(rangeDays, now) : null
  const [listings, models, creators, previousListings, previousModels, previousPages] = await prisma.$transaction([
    prisma.listing.findMany({
      where: { id: { in: listingIds } },
      select: { id: true, title: true, status: true, modelId: true, imgs: true, purchaseInfo: { select: { finishInfo: { select: { gallery: true } } } }, model: { select: coverModelSelect } },
    }),
    prisma.myModel.findMany({ where: { id: { in: modelIds } }, select: { id: true, ...coverModelSelect } }),
    prisma.creator.findMany({ select: { id: true, name: true, slug: true } }),
    groupItems('listing', { ...previousWhere, itemId: { in: previousWhere ? listingIds : [] } }),
    groupItems('model', { ...previousWhere, itemId: { in: previousWhere ? modelIds : [] } }),
    prisma.pageViewDaily.groupBy({ by: ['page'], where: previousWhere ?? { page: { in: [] } }, _sum: { views: true }, orderBy: { page: 'asc' } }),
  ])
  const previousListingViews = sumMap(previousListings)
  const previousModelViews = sumMap(previousModels)
  const previousPageViews = new Map(previousPages.map(row => [row.page, row._sum?.views ?? 0]))
  const getPrevious = (map: Map<number | string, number>, key: number | string) => previousWhere ? (map.get(key) ?? 0) : null

  const listingById = new Map(listings.map(listing => [listing.id, listing]))
  const topListings = listingRows.filter(row => listingById.has(row.itemId)).slice(0, TOP_ITEM_LIMIT).map((row) => {
    const listing = listingById.get(row.itemId)!
    const src = listing.imgs[0] ?? listing.purchaseInfo.finishInfo?.gallery[0] ?? null
    return {
      id: row.itemId,
      name: listing.title || listing.model.name_zh,
      views: row._sum?.views ?? 0,
      previousViews: getPrevious(previousListingViews, row.itemId),
      cover: { model: listing.model, src, finishFallback: false },
      link: getListingStatsLink(listing),
    }
  })
  const modelById = new Map(models.map(model => [model.id, model]))
  const topModels = modelRows.filter(row => modelById.has(row.itemId)).slice(0, TOP_ITEM_LIMIT).map((row) => {
    const model = modelById.get(row.itemId)!
    return {
      id: row.itemId,
      name: model.name_zh,
      views: row._sum?.views ?? 0,
      previousViews: getPrevious(previousModelViews, row.itemId),
      cover: { model, src: null, finishFallback: true },
    }
  })

  const creatorById = new Map(creators.map(creator => [creator.id, creator]))
  const pages = pageRows
    .map((row, index) => {
      const parsed = parsePageKey(row.page)
      if (!parsed) return null
      const creator = parsed.creatorId ? creatorById.get(parsed.creatorId) : undefined
      //已刪除的頻道查不到名稱，跟商品、作品一樣不列出
      if (parsed.type === 'creator' && !creator) return null
      const name = parsed.type === 'creator' ? `創作者頻道：${creator!.name}` : PAGE_TYPE_LABELS[parsed.type]
      const link = { home: '/', shop: '/shop', creators: '/creator' }[parsed.type as string] ?? (creator ? `/creator/${creator.slug}` : undefined)
      return { id: index + 1, name, views: row._sum?.views ?? 0, previousViews: getPrevious(previousPageViews, row.page), link }
    })
    .filter((page): page is NonNullable<typeof page> => !!page)
    .sort((a, b) => b.views - a.views)
  return { pages, listings: topListings, models: topModels }
}

export interface ItemViewCount {
  total: number
  recent: number // 最近 7 天（含今天）
  // 只有商品有：累計加入購物車人次、含這件商品的訂單筆數（含取消的）、其中已確認入帳的筆數
  carts?: number
  orders?: number
  paid?: number
}
export const ITEM_VIEW_RECENT_DAYS = 7

// 某一類（商品或作品）每一項的累計與最近 7 天瀏覽次數，給後台卡片顯示；商品另外帶累計的加入購物車、下單與成交
export async function getItemViewCounts(kind: ViewItemKind, now = new Date()): Promise<Record<number, ItemViewCount>> {
  if (kind === 'model') {
    const [totals, recents] = await prisma.$transaction([
      groupItems(kind, {}),
      groupItems(kind, rangeWhere(ITEM_VIEW_RECENT_DAYS, now)),
    ])
    const recentById = sumMap(recents)
    return Object.fromEntries(totals.map(row => [row.itemId, { total: row._sum?.views ?? 0, recent: recentById.get(row.itemId) ?? 0 }]))
  }
  const orderWhere = await getOrderRangeWhere(0, now)
  const [totals, recents, cartRows, orderRows, paidRows] = await prisma.$transaction([
    groupItems(kind, {}),
    groupItems(kind, rangeWhere(ITEM_VIEW_RECENT_DAYS, now)),
    groupItems(CART_ADD_KIND, {}),
    groupOrderItems(orderWhere),
    groupOrderItems({ ...orderWhere, status: { in: PAID_ORDER_STATUSES } }),
  ])
  const totalById = sumMap(totals)
  const recentById = sumMap(recents)
  const cartById = sumMap(cartRows)
  const orderById = countByListing(orderRows)
  const paidById = countByListing(paidRows)
  const ids = new Set([...totalById.keys(), ...cartById.keys(), ...orderById.keys()])
  return Object.fromEntries([...ids].map(id => [id, {
    total: totalById.get(id) ?? 0,
    recent: recentById.get(id) ?? 0,
    carts: cartById.get(id) ?? 0,
    orders: orderById.get(id) ?? 0,
    paid: paidById.get(id) ?? 0,
  }]))
}

// 訂單的期間條件：期間開始與開始統計的日子取較晚者，瀏覽與加入購物車只從開始統計才有，訂單也只算這之後的，轉換率才不會失真（rangeDays 為 0 代表全部）
// 還沒有任何統計資料時不算任何訂單
async function getOrderRangeWhere(rangeDays: number, now: Date) {
  const first = await prisma.siteViewDaily.findFirst({ orderBy: { day: 'asc' }, select: { day: true } })
  const sinceDay = first ? toDateKey(first.day) : shiftDateKey(getTaipeiDateKey(now), 1)
  const rangeStart = rangeDays ? shiftDateKey(getTaipeiDateKey(now), 1 - rangeDays) : sinceDay
  const startDay = rangeStart > sinceDay ? rangeStart : sinceDay
  return { createdAt: { gte: taipeiDayStart(startDay) } }
}

// 依商品統計訂單筆數（orderWhere 為訂單本身的條件，例如建立時間、狀態）
function groupOrderItems(orderWhere: object) {
  return prisma.orderItem.groupBy({ by: ['listingId'], where: { listingId: { not: null }, order: orderWhere }, _count: { _all: true }, orderBy: { listingId: 'asc' } })
}
function countByListing(rows: { listingId: number | null, _count?: unknown }[]): Map<number, number> {
  return new Map(rows.map(row => [row.listingId!, (row._count as { _all: number })._all]))
}

export interface SourceStat {
  source: string
  label: string
  visits: number
  previousVisits: number | null // 前一段同長度期間；期間為全部時為 null
}

// 訪客來源：期間內各來源的到訪次數，由多到少（rangeDays 為 0 代表全部）
export async function getSourceStats(rangeDays: number, now = new Date()): Promise<SourceStat[]> {
  const previousWhere = rangeDays ? previousRangeWhere(rangeDays, now) : null
  const [rows, previousRows] = await prisma.$transaction([
    prisma.sourceVisitDaily.groupBy({ by: ['source'], where: rangeWhere(rangeDays, now), _sum: { visits: true }, orderBy: { source: 'asc' } }),
    prisma.sourceVisitDaily.groupBy({ by: ['source'], where: previousWhere ?? { source: { in: [] } }, _sum: { visits: true }, orderBy: { source: 'asc' } }),
  ])
  const previousBySource = new Map(previousRows.map(row => [row.source, row._sum?.visits ?? 0]))
  return rows
    .map(row => ({
      source: row.source,
      label: getSourceLabel(row.source),
      visits: row._sum?.visits ?? 0,
      previousVisits: previousWhere ? (previousBySource.get(row.source) ?? 0) : null,
    }))
    .sort((a, b) => b.visits - a.visits)
}

export interface ListingConversion {
  id: number
  name: string
  status: number // 商品狀態（ListingStatus）
  modelId: number
  views: number // 瀏覽人次（同一訪客每天一次）
  carts: number // 加入購物車人次（同一訪客每天每件一次）
  orders: number // 期間內建立、含這件商品的訂單筆數（含之後取消的）
  paid: number // 其中已確認入帳的筆數
}

// 商品轉換：期間內每件商品的瀏覽 → 加入購物車 → 下單 → 成交；有任一數字的商品才列出，已刪除的商品不列
export async function getListingConversions(rangeDays: number, now = new Date()): Promise<ListingConversion[]> {
  const where = rangeWhere(rangeDays, now)
  const orderWhere = await getOrderRangeWhere(rangeDays, now)
  const [viewRows, cartRows, orderRows, paidRows] = await prisma.$transaction([
    groupItems('listing', where),
    groupItems(CART_ADD_KIND, where),
    groupOrderItems(orderWhere),
    groupOrderItems({ ...orderWhere, status: { in: PAID_ORDER_STATUSES } }),
  ])
  const views = sumMap(viewRows)
  const carts = sumMap(cartRows)
  const orders = countByListing(orderRows)
  const paid = countByListing(paidRows)
  const ids = [...new Set([...views.keys(), ...carts.keys(), ...orders.keys()])]
  if (!ids.length) return []
  const listings = await prisma.listing.findMany({ where: { id: { in: ids } }, select: { id: true, title: true, status: true, modelId: true, model: { select: { name_zh: true } } } })
  return listings
    .map(listing => ({
      id: listing.id,
      name: listing.title || listing.model.name_zh,
      status: listing.status,
      modelId: listing.modelId,
      views: views.get(listing.id) ?? 0,
      carts: carts.get(listing.id) ?? 0,
      orders: orders.get(listing.id) ?? 0,
      paid: paid.get(listing.id) ?? 0,
    }))
    .sort((a, b) => b.views - a.views || b.orders - a.orders)
}
