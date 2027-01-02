import { randomInt } from 'node:crypto'
import type { H3Event } from 'h3'
import type { Order, PokeBoard, PokeHole, PokePrize, Prisma } from '@prisma/client'
import { prisma } from '@/server/utils/prisma'
import { clearPublicCacheKeys, getCachedPublicData } from '@/server/utils/publicCache'
import { broadcastPokeBoardChanged } from '@/server/utils/pokeRealtime'
import { sendUserMails } from '@/server/utils/orderMail'
import { getMailBrand } from '@/server/utils/siteSetting'
import { findGrantableAuthUsers } from '@/server/utils/memberAdmin'
import { getCouponGrantIssue, lockCoupon } from '@/server/utils/coupon'
import { KIT_STOCK_LOCK_TRANSACTION, kitStockQueries, lockKitStock, toKitStock } from '@/server/utils/digitalKit'
import { assertOwnManagedImageUrl, deleteManagedImages, uploadManagedImage } from '@/server/utils/managedImage'
import { SHOP_KITS_CACHE_KEY } from '@/server/utils/kitShop'
import { FESTIVAL_GIFTS_CACHE_KEY } from '@/server/utils/festivalGift'
import { findKit, listKits } from '@/server/kits'
import { CouponDistribution } from '~/types/coupon'
import type {
    AdminPokeBoard, AdminPokeWin, MyPokeStatus, MyPokeWin, PokeBoardInput, PokeBoardOpenEditableInput, PokePrizeInput, PokeBoardStatus, PokeChanceGrantInput,
    PokeChanceGrantResult, PokeChoices, PokeNavStatus, PokeOrderPrize, PokePageData, PokePendingPrizes, PokePrizeType, PokeResult, PokeSettingsInput, PokeWinStatus, PublicPokeBoard,
} from '~/types/pokeGame'
import {
    buildPokeLayout, buildPokePrizeMail, countOrderPokeChances, getPokeWinDisplayStatus, isPokeNavDotOn, parsePokeBoostInput, POKE_BOOSTS_MAX, POKE_LAST_HOLE_POSITION, pickRecentPokeWins, POKE_BOARD_CACHE_KEY, POKE_BOARD_CACHE_MAX_AGE_MS, getInitialPokeWinStatus, getOrderPokeAmount, getPokeBlocker, getPokeWinResolvedStatus, isPokeWinTodo,
    parsePokeBoardInput, parsePokeBoardOpenEditableInput, POKE_POSTER_FILE_PREFIX, POKE_POSTER_SPEC, toPublicPokePrizes,
} from '~/utils/pokeGame'
import { DEFAULT_SITE_SETTINGS, omitPokeSettings, toSiteSettings, type SiteSettings } from '~/utils/siteSetting'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 洞洞樂的 server 端流程：站長管理（呼叫端第一行要先 requireOwner）、前台盤面、會員戳洞、訂單送／收回次數；規則見 docs/poke-game.md
// 還沒戳開的洞裡是什麼只存在資料庫，任何公開或會員 API 都不回；會員 Email 只回給站長

const NOT_FOUND = '找不到這一盤洞洞樂'
const SETTING_ID = 1
type Db = Prisma.TransactionClient | typeof prisma
type BoardWithPrizes = PokeBoard & { prizes: PokePrize[] }

// 前台看得到的盤面變了（戳洞、開盤、結束、改文字、開關功能）：先清公開快取，再廣播通知開著洞洞樂頁的人重讀
// 要在回應前 await 完成（serverless 送出回應後可能被凍結）
async function notifyPokeBoardChanged(extraCacheKeys: string[] = []) {
    await clearPublicCacheKeys([POKE_BOARD_CACHE_KEY, ...extraCacheKeys])
    await broadcastPokeBoardChanged()
}

// ---------- 設定（存在網站設定那一筆，公開資料） ----------

export async function loadPokeSettings(client: Db = prisma): Promise<PokeSettingsInput> {
    const row = await client.siteSetting.findUnique({
        where: { id: SETTING_ID },
        select: { pokeGameEnabled: true, pokeSpendPerChance: true, pokeBuyEnabled: true, pokeBuyPrice: true, pokeBuyMaxPerOrder: true },
    })
    const settings = toSiteSettings(row)
    return {
        enabled: settings.pokeGameEnabled,
        spendPerChance: settings.pokeSpendPerChance,
        buyEnabled: settings.pokeBuyEnabled,
        buyPrice: settings.pokeBuyPrice,
        buyMaxPerOrder: settings.pokeBuyMaxPerOrder,
    }
}

// 只改洞洞樂的設定欄位，回傳整份網站設定讓前端直接換掉（全站立即套用主選單的入口）；清快取由 utils/publicCachePolicy.ts 依路徑處理
export async function savePokeSettings(input: PokeSettingsInput): Promise<SiteSettings> {
    const data = {
        pokeGameEnabled: input.enabled,
        pokeSpendPerChance: input.spendPerChance,
        pokeBuyEnabled: input.buyEnabled,
        pokeBuyPrice: input.buyPrice,
        pokeBuyMaxPerOrder: input.buyMaxPerOrder,
    }
    const { announcementStartsAt: _starts, announcementEndsAt: _ends, ...defaults } = omitPokeSettings(DEFAULT_SITE_SETTINGS)
    const saved = toSiteSettings(await prisma.siteSetting.upsert({ where: { id: SETTING_ID }, update: data, create: { id: SETTING_ID, ...defaults, ...data } }))
    await notifyPokeBoardChanged()
    return saved
}

// ---------- 海報圖 ----------

export async function uploadPokePoster(data: Buffer): Promise<string> {
    return await uploadManagedImage(POKE_POSTER_SPEC, POKE_POSTER_FILE_PREFIX, data)
}
export async function deletePokePosters(urls: string[]) {
    await deleteManagedImages(urls.filter(Boolean), POKE_POSTER_FILE_PREFIX)
}
// 刪除剛上傳、但儲存失敗而沒用到的海報：任何盤面正在用的不刪
export async function deleteUnusedPokePosters(urls: string[]) {
    if (!urls.length) return
    const inUse = await prisma.pokeBoard.findMany({ where: { posterUrl: { in: urls } }, select: { posterUrl: true } })
    const used = new Set(inUse.map(row => row.posterUrl))
    await deletePokePosters(urls.filter(url => !used.has(url)))
}

// ---------- 站長 ----------

export async function requirePokeBoard(event: H3Event): Promise<BoardWithPrizes> {
    const id = parsePositiveInt(getRouterParam(event, 'id'))
    const board = id ? await prisma.pokeBoard.findUnique({ where: { id }, include: { prizes: { orderBy: { sort: 'asc' } } } }) : null
    if (!board) throw createError({ statusCode: 404, message: NOT_FOUND })
    return board
}

// 獎品現在自動發會不會失敗（券停用、過期、不是會員專屬；套件下架或限量不夠這盤剩下的份數），站長開盤前與列表上提醒
function prizeIssue(prize: Pick<PokePrize, 'type' | 'couponId' | 'kitSlug'>, left: number, coupons: Map<number, Parameters<typeof getCouponGrantIssue>[0]>, kitRemaining: Map<string, number | null>): string | null {
    if (prize.type === 'coupon') return getCouponGrantIssue(coupons.get(prize.couponId ?? 0))
    if (prize.type === 'kit') {
        if (!findKit(prize.kitSlug)) return '套件已下架'
        const remaining = kitRemaining.get(prize.kitSlug ?? '') ?? null
        if (remaining !== null && left > remaining) return remaining ? `套件限量只剩 ${remaining} 盒，不夠這盤剩下的 ${left} 個` : '套件已送完'
    }
    return null
}

async function loadPrizeContext(prizes: Pick<PokePrize, 'couponId' | 'kitSlug'>[]) {
    const couponIds = [...new Set(prizes.flatMap(prize => prize.couponId ? [prize.couponId] : []))]
    const kitSlugs = [...new Set(prizes.flatMap(prize => prize.kitSlug ? [prize.kitSlug] : []))]
    const [coupons, settings, counts, reserved] = await prisma.$transaction([
        prisma.coupon.findMany({ where: { id: { in: couponIds } } }),
        ...kitStockQueries(kitSlugs),
    ])
    const stock = toKitStock(kitSlugs, settings, counts, reserved)
    return {
        coupons: new Map(coupons.map(coupon => [coupon.id, coupon])),
        kitRemaining: new Map([...stock].map(([slug, value]) => [slug, value.remaining])),
    }
}

export async function listAdminPokeBoards(): Promise<AdminPokeBoard[]> {
    const boards = await prisma.pokeBoard.findMany({
        orderBy: { id: 'desc' },
        include: { prizes: { orderBy: { sort: 'asc' } }, holes: { where: { pokedAt: { not: null } }, select: { position: true, prizeId: true, prizeStatus: true } } },
    })
    const context = await loadPrizeContext(boards.flatMap(board => board.prizes))
    return boards.map((board) => {
        const won = new Map<number, number>()
        for (const hole of board.holes) if (hole.prizeId !== null) won.set(hole.prizeId, (won.get(hole.prizeId) ?? 0) + 1)
        return {
            id: board.id,
            name: board.name,
            title: board.title,
            description: board.description,
            posterUrl: board.posterUrl,
            holeCount: board.holeCount,
            perUserLimit: board.perUserLimit,
            status: board.status as PokeBoardStatus,
            openedAt: board.openedAt?.toISOString() ?? null,
            closedAt: board.closedAt?.toISOString() ?? null,
            createdAt: board.createdAt.toISOString(),
            pokedCount: board.holes.filter(hole => hole.position >= 0).length,
            lastPrizeAwarded: board.holes.some(hole => hole.position === POKE_LAST_HOLE_POSITION),
            todoCount: board.holes.filter(hole => isPokeWinTodo(hole.prizeStatus)).length,
            prizes: board.prizes.map((prize) => {
                const prizeWon = won.get(prize.id) ?? 0
                return {
                    id: prize.id,
                    tier: prize.tier,
                    type: prize.type as PokePrizeType,
                    name: prize.name,
                    couponId: prize.couponId,
                    kitSlug: prize.kitSlug,
                    quantity: prize.quantity,
                    redeemBy: prize.redeemBy?.toISOString() ?? null,
                    redeemNote: prize.redeemNote,
                    isGrand: prize.isGrand,
                    isBoost: prize.isBoost,
                    isLastHole: prize.isLastHole,
                    won: prizeWon,
                    issue: board.status === 'closed' ? null : prizeIssue(prize, prize.quantity - prizeWon, context.coupons, context.kitRemaining),
                }
            }),
        }
    })
}

// 新增／編輯表單的選項：所有套件（含剩下幾盒）與會員專屬券
export async function getPokeChoices(): Promise<PokeChoices> {
    const kits = listKits()
    const [coupons, settings, counts, reserved] = await prisma.$transaction([
        prisma.coupon.findMany({ where: { distribution: CouponDistribution.會員專屬 }, orderBy: { id: 'desc' } }),
        ...kitStockQueries(kits.map(kit => kit.slug)),
    ])
    const stock = toKitStock(kits.map(kit => kit.slug), settings, counts, reserved)
    return {
        kits: kits.map(kit => ({ slug: kit.slug, title: kit.title, remaining: stock.get(kit.slug)?.remaining ?? null })),
        coupons: coupons.map(coupon => ({ id: coupon.id, name: coupon.name, title: coupon.title, issue: getCouponGrantIssue(coupon) })),
    }
}

function toPrizeRow(prize: PokePrizeInput, sort: number, flags: { isBoost?: boolean, isLastHole?: boolean } = {}) {
    return { ...prize, redeemBy: prize.redeemBy ? new Date(prize.redeemBy) : null, sort, ...flags }
}
// 一般獎項依序排，最後一洞獎排在最後
function toPrizeRows(input: PokeBoardInput) {
    const rows = input.prizes.map((prize, sort) => toPrizeRow(prize, sort))
    return input.lastPrize ? [...rows, toPrizeRow(input.lastPrize, rows.length, { isLastHole: true })] : rows
}

export async function createPokeBoard(input: PokeBoardInput) {
    assertOwnManagedImageUrl(input.posterUrl)
    const { prizes: _prizes, lastPrize: _lastPrize, ...board } = input
    await prisma.pokeBoard.create({ data: { ...board, status: 'draft', prizes: { create: toPrizeRows(input) } } })
}

// 準備中：全部都能改（獎品整批換掉）；開盤後：只能改名稱、標題、說明、海報、每人上限（上限不能低於已經有人戳到的洞數也沒關係，只是之後不能再戳）、
// 實體獎品的兌換期限與說明，以及還沒送出的最後一洞獎
export async function updatePokeBoard(board: BoardWithPrizes, body: unknown) {
    if (board.status === 'draft') {
        const input = requireValidInput(parsePokeBoardInput(body))
        assertOwnManagedImageUrl(input.posterUrl)
        const { prizes: _prizes, lastPrize: _lastPrize, ...data } = input
        const { count } = await prisma.$transaction(async (tx) => {
            const updated = await tx.pokeBoard.updateMany({ where: { id: board.id, status: 'draft' }, data })
            if (!updated.count) return updated
            await tx.pokePrize.deleteMany({ where: { boardId: board.id } })
            await tx.pokePrize.createMany({ data: toPrizeRows(input).map(prize => ({ ...prize, boardId: board.id })) })
            return updated
        })
        if (!count) throw createError({ statusCode: 409, message: '這一盤剛剛開盤了，獎品不能再改，請重新整理' })
        if (board.posterUrl !== input.posterUrl) await deletePokePosters([board.posterUrl])
        return
    }
    const { prizeRedeems, lastPrize, ...input }: PokeBoardOpenEditableInput = requireValidInput(parsePokeBoardOpenEditableInput(body))
    if (input.perUserLimit !== null && input.perUserLimit > board.holeCount) throw createError({ statusCode: 400, message: '每人最多戳幾洞不能超過洞數' })
    assertOwnManagedImageUrl(input.posterUrl)
    //兌換期限與說明只改這一盤的實體獎品（延長期限後，還沒下單的獎品就能再附上）
    const physicalIds = new Set(board.prizes.filter(prize => prize.type === 'physical').map(prize => prize.id))
    await prisma.$transaction([
        prisma.pokeBoard.update({ where: { id: board.id }, data: input }),
        ...prizeRedeems.filter(row => physicalIds.has(row.id)).map(row => prisma.pokePrize.update({
            where: { id: row.id },
            data: { redeemBy: row.redeemBy ? new Date(row.redeemBy) : null, redeemNote: row.redeemNote },
        })),
    ])
    if (lastPrize !== undefined) await replaceLastPrize(board, lastPrize)
    if (board.posterUrl !== input.posterUrl) await deletePokePosters([board.posterUrl])
    await notifyPokeBoardChanged()
}

// 最後一洞獎的鎖：換掉獎品與戳開最後一洞發獎依序進行，不會發出剛被換掉的獎
async function lockLastPrize(tx: Prisma.TransactionClient, boardId: number) {
    await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext(${`poke-last:${boardId}`}))`
}

// 開盤後換掉最後一洞獎（還沒有人得到才能換；null 為拿掉）：還沒送出的最後一洞獎沒有洞參照，直接刪掉重建
async function replaceLastPrize(board: PokeBoard, prize: PokePrizeInput | null) {
    await prisma.$transaction(async (tx) => {
        await lockLastPrize(tx, board.id)
        const current = await tx.pokeBoard.findUniqueOrThrow({ where: { id: board.id }, select: { status: true, _count: { select: { prizes: true } } } })
        if (current.status !== 'open') throw createError({ statusCode: 409, message: '這一盤已經結束，最後一洞獎不能再改' })
        const awarded = await tx.pokeHole.count({ where: { boardId: board.id, position: POKE_LAST_HOLE_POSITION } })
        if (awarded) throw createError({ statusCode: 409, message: '最後一洞獎已經送出，不能再改' })
        await tx.pokePrize.deleteMany({ where: { boardId: board.id, isLastHole: true } })
        if (prize) await tx.pokePrize.create({ data: { ...toPrizeRow(prize, current._count.prizes, { isLastHole: true }), boardId: board.id } })
    })
}

// 開盤後加碼：新獎項用 crypto 亂數放進還沒戳開的銘謝惠顧洞（站長也不知道在哪）；
// 先鎖住這些洞（FOR UPDATE），同時有人戳到其中一洞時會等加碼完成，戳開就拿到加碼的獎
export async function boostPokeBoard(board: BoardWithPrizes, body: unknown) {
    const prize = requireValidInput(parsePokeBoostInput(body))
    if (board.status !== 'open') throw createError({ statusCode: 409, message: '只有開放中的盤面可以加碼' })
    if (board.prizes.filter(item => item.isBoost).length >= POKE_BOOSTS_MAX) throw createError({ statusCode: 409, message: `一盤最多加碼 ${POKE_BOOSTS_MAX} 次` })
    await prisma.$transaction(async (tx) => {
        const misses = await tx.$queryRaw<{ id: number }[]>`SELECT "id" FROM "PokeHole" WHERE "boardId" = ${board.id} AND "position" >= 0 AND "pokedAt" IS NULL AND "prizeId" IS NULL FOR UPDATE`
        const current = await tx.pokeBoard.findUniqueOrThrow({ where: { id: board.id }, select: { status: true } })
        if (current.status !== 'open') throw createError({ statusCode: 409, message: '這一盤剛剛結束了' })
        if (misses.length < prize.quantity) throw createError({ statusCode: 400, message: misses.length ? `只剩 ${misses.length} 個銘謝惠顧的洞，加碼數量不能超過` : '已經沒有銘謝惠顧的洞可以加碼了' })
        const ids = misses.map(row => row.id)
        for (let i = ids.length - 1; i > 0; i--) {
            const j = randomInt(i + 1)
            ;[ids[i], ids[j]] = [ids[j]!, ids[i]!]
        }
        const last = await tx.pokePrize.aggregate({ where: { boardId: board.id }, _max: { sort: true } })
        const created = await tx.pokePrize.create({ data: { ...toPrizeRow(prize, (last._max.sort ?? 0) + 1, { isBoost: true }), boardId: board.id }, select: { id: true } })
        await tx.pokeHole.updateMany({ where: { id: { in: ids.slice(0, prize.quantity) }, pokedAt: null, prizeId: null }, data: { prizeId: created.id } })
    })
    await notifyPokeBoardChanged()
}

// 還沒有人戳過才能刪（保留中獎紀錄）；刪除條件寫在同一個指令裡，避免刪除的同時有人戳
export async function deletePokeBoard(board: PokeBoard) {
    const { count } = await prisma.pokeBoard.deleteMany({ where: { id: board.id, holes: { none: { pokedAt: { not: null } } } } })
    if (!count) throw createError({ statusCode: 409, message: '已經有人戳過這一盤，不能刪除；要結束請按「結束這一盤」' })
    await deletePokePosters([board.posterUrl])
}

// 開盤：同時只能有一盤開放中；用 crypto 亂數把獎品排進洞裡，排好後獎品與洞數不能再改
export async function openPokeBoard(board: BoardWithPrizes) {
    if (board.status !== 'draft') throw createError({ statusCode: 409, message: '只有準備中的盤面可以開盤' })
    //最後一洞獎不排進洞裡
    const regular = board.prizes.filter(prize => !prize.isLastHole)
    if (!regular.length) throw createError({ statusCode: 400, message: '請先設定獎項' })
    const layout = buildPokeLayout(regular, board.holeCount, max => randomInt(max))
    await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext('poke-board-open'))`
        const opened = await tx.pokeBoard.findFirst({ where: { status: 'open' }, select: { title: true } })
        if (opened) throw createError({ statusCode: 409, message: `「${opened.title}」還在開放中，請先結束它再開新的一盤` })
        const { count } = await tx.pokeBoard.updateMany({ where: { id: board.id, status: 'draft' }, data: { status: 'open', openedAt: new Date() } })
        if (!count) throw createError({ statusCode: 409, message: '這一盤剛剛被修改了，請重新整理' })
        await tx.pokeHole.createMany({ data: layout.map((prizeId, position) => ({ boardId: board.id, position, prizeId })) })
    })
    await notifyPokeBoardChanged()
}

export async function closePokeBoard(board: PokeBoard) {
    const { count } = await prisma.pokeBoard.updateMany({ where: { id: board.id, status: 'open' }, data: { status: 'closed', closedAt: new Date() } })
    if (!count) throw createError({ statusCode: 409, message: '這一盤不是開放中' })
    await notifyPokeBoardChanged()
}

export async function listPokeWins(board: PokeBoard): Promise<AdminPokeWin[]> {
    const holes = await prisma.pokeHole.findMany({
        where: { boardId: board.id, pokedAt: { not: null }, prizeId: { not: null } },
        include: { prize: true, order: { select: { orderNo: true } } },
        orderBy: { pokedAt: 'desc' },
    })
    const now = new Date()
    const userIds = [...new Set(holes.flatMap(hole => hole.userId ? [hole.userId] : []))]
    const profiles = await prisma.profile.findMany({ where: { userId: { in: userIds } }, select: { userId: true, name: true } })
    const nicknames = new Map(profiles.map(profile => [profile.userId, profile.name]))
    return holes.map(hole => ({
        holeId: hole.id,
        position: hole.position,
        userId: hole.userId ?? '',
        email: hole.email ?? '',
        nickname: nicknames.get(hole.userId ?? '') ?? '',
        tier: hole.prize?.tier ?? '',
        prizeName: hole.prize?.name ?? '',
        type: (hole.prize?.type ?? 'physical') as PokePrizeType,
        status: getPokeWinDisplayStatus((hole.prizeStatus ?? 'granted') as PokeWinStatus, hole.prize?.redeemBy ?? null, now),
        issue: hole.issue,
        redeemBy: hole.prize?.redeemBy?.toISOString() ?? null,
        orderNo: hole.order?.orderNo ?? null,
        pokedAt: hole.pokedAt!.toISOString(),
        resolvedAt: hole.resolvedAt?.toISOString() ?? null,
    }))
}

// 站長標記實體獎品已寄出、或自動發獎失敗的已另外處理（條件式更新，重複按不會出錯）
export async function resolvePokeWin(event: H3Event) {
    const holeId = parsePositiveInt(getRouterParam(event, 'holeId'))
    const hole = holeId ? await prisma.pokeHole.findUnique({ where: { id: holeId }, select: { id: true, boardId: true, prizeStatus: true } }) : null
    if (!hole) throw createError({ statusCode: 404, message: '找不到這筆中獎紀錄' })
    const next = getPokeWinResolvedStatus(hole.prizeStatus)
    if (!next) throw createError({ statusCode: 409, message: '這筆已經處理過了' })
    const { count } = await prisma.pokeHole.updateMany({ where: { id: hole.id, prizeStatus: hole.prizeStatus }, data: { prizeStatus: next, resolvedAt: new Date() } })
    if (!count) throw createError({ statusCode: 409, message: '這筆剛被更新過，請重新整理' })
    return hole.boardId
}

async function addChances(tx: Prisma.TransactionClient, userId: string, delta: number, log: { reason: string, orderId?: number, holeId?: number, note?: string }) {
    await tx.pokeChance.upsert({ where: { userId }, update: { balance: { increment: delta } }, create: { userId, balance: delta } })
    await tx.pokeChanceLog.create({ data: { userId, delta, ...log } })
}

// 站長手動發次數（活動補償、送老客人）：只發給 Email 已驗證、沒被刪除的帳號
export async function grantPokeChances(input: PokeChanceGrantInput): Promise<PokeChanceGrantResult> {
    const users = await findGrantableAuthUsers(input.userIds, [])
    if (users.length) {
        await prisma.$transaction(async (tx) => {
            for (const user of users) await addChances(tx, user.id, input.amount, { reason: 'admin', note: input.note })
        })
    }
    return { granted: users.length, unavailableUsers: input.userIds.length - users.length }
}

// ---------- 訂單送／收回次數（在訂單動作的交易裡呼叫） ----------

// 確認入帳：功能開放、有設定滿額條件時，依商品金額（扣掉優惠、不含運費、不含加購金額）送次數，再加上金錢加購的次數（已付錢，功能關閉也照送、先存著）；
// 同一筆訂單只送一次（唯一鍵），退款時整筆收回；回傳這次送了幾次（寫進確認入帳通知信）
export async function awardOrderPokeChances(tx: Prisma.TransactionClient, order: Pick<Order, 'id' | 'userId' | 'itemsTotal' | 'discount' | 'pokeBuyCount'>): Promise<number> {
    const settings = await loadPokeSettings(tx)
    const chances = (settings.enabled ? countOrderPokeChances(getOrderPokeAmount(order), settings.spendPerChance) : 0) + order.pokeBuyCount
    if (!chances) return 0
    const existing = await tx.pokeChanceLog.findUnique({ where: { orderId_reason: { orderId: order.id, reason: 'order' } }, select: { id: true } })
    if (existing) return 0
    await addChances(tx, order.userId, chances, { reason: 'order', orderId: order.id })
    return chances
}

// 退款：收回這筆訂單送的次數，已經用掉的讓餘額變成負數，之後送的先抵扣（已發出的獎品不自動收回）
export async function revokeOrderPokeChances(tx: Prisma.TransactionClient, order: Pick<Order, 'id' | 'userId'>) {
    const awarded = await tx.pokeChanceLog.findUnique({ where: { orderId_reason: { orderId: order.id, reason: 'order' } }, select: { delta: true } })
    if (!awarded) return
    const refunded = await tx.pokeChanceLog.findUnique({ where: { orderId_reason: { orderId: order.id, reason: 'refund' } }, select: { id: true } })
    if (refunded) return
    await addChances(tx, order.userId, -awarded.delta, { reason: 'refund', orderId: order.id })
}

// 訂單送了幾次（買家訂單頁顯示用）；退款收回的另外回傳
export async function getOrderPokeChances(orderId: number): Promise<{ awarded: number, revoked: boolean } | null> {
    const logs = await prisma.pokeChanceLog.findMany({ where: { orderId }, select: { reason: true, delta: true } })
    const awarded = logs.find(log => log.reason === 'order')
    if (!awarded) return null
    return { awarded: awarded.delta, revoked: logs.some(log => log.reason === 'refund') }
}

// ---------- 實體獎品隨下一筆訂單寄出（在訂單流程的交易裡呼叫） ----------

// 等著附上訂單的實體獎品：還沒附上、沒過兌換期限
function pendingPrizeWhere(userId: string, now: Date): Prisma.PokeHoleWhereInput {
    return { userId, prizeStatus: 'pending', orderId: null, prize: { type: 'physical', OR: [{ redeemBy: null }, { redeemBy: { gt: now } }] } }
}
const orderPrizeSelect = { id: true, prize: { select: { tier: true, name: true, redeemNote: true, redeemBy: true } } } as const
type OrderPrizeRow = Prisma.PokeHoleGetPayload<{ select: typeof orderPrizeSelect }>
function toOrderPrize(hole: OrderPrizeRow): PokeOrderPrize {
    return { holeId: hole.id, tier: hole.prize?.tier ?? '', name: hole.prize?.name ?? '', redeemNote: hole.prize?.redeemNote ?? '' }
}

// 結帳頁預告「這次會一起寄出」：跟下單時附上的條件相同
export async function listPendingPokePrizes(userId: string, client: Db = prisma): Promise<PokeOrderPrize[]> {
    const holes = await client.pokeHole.findMany({ where: pendingPrizeWhere(userId, new Date()), select: orderPrizeSelect, orderBy: { pokedAt: 'asc' } })
    return holes.map(toOrderPrize)
}

// 頭像選單、商店與購物車的提醒：回傳查詢讓會員摘要併進同一個 $transaction
export function pendingPokePrizesQuery(userId: string) {
    return prisma.pokeHole.findMany({ where: pendingPrizeWhere(userId, new Date()), select: { prize: { select: { redeemBy: true } } } })
}
export function toPokePendingPrizes(rows: { prize: { redeemBy: Date | null } | null }[]): PokePendingPrizes {
    const deadlines = rows.flatMap(row => row.prize?.redeemBy ? [row.prize.redeemBy.getTime()] : [])
    return { count: rows.length, nearestRedeemBy: deadlines.length ? new Date(Math.min(...deadlines)).toISOString() : null }
}

// 下單：把所有等著寄的實體獎品附到這筆訂單（數位套件訂單不走這裡）；同一位買家的下單已經依序處理，條件式更新避免重複附上
export async function attachPendingPokePrizes(tx: Prisma.TransactionClient, userId: string, orderId: number, now: Date) {
    await tx.pokeHole.updateMany({ where: pendingPrizeWhere(userId, now), data: { prizeStatus: 'attached', orderId } })
}

// 訂單上附的獎品（訂單明細、站長訂單管理）
export async function listOrderPokePrizes(orderId: number): Promise<PokeOrderPrize[]> {
    const holes = await prisma.pokeHole.findMany({ where: { orderId }, select: orderPrizeSelect, orderBy: { pokedAt: 'asc' } })
    return holes.map(toOrderPrize)
}
// 站長訂單管理一起查出附上的獎品
export const orderPokeHolesRelation = { select: orderPrizeSelect, orderBy: { pokedAt: 'asc' } } as const
export function toOrderPokePrizes(holes: OrderPrizeRow[]): PokeOrderPrize[] {
    return holes.map(toOrderPrize)
}

// 訂單取消：買家自己取消或逾期未付款 → 獎品作廢；站長取消或退款 → 退回等下一筆訂單（兌換期限照舊）
export async function releaseOrderPokePrizes(tx: Prisma.TransactionClient, orderId: number, mode: 'forfeit' | 'return') {
    if (mode === 'forfeit') await tx.pokeHole.updateMany({ where: { orderId, prizeStatus: 'attached' }, data: { prizeStatus: 'forfeited', resolvedAt: new Date() } })
    else await tx.pokeHole.updateMany({ where: { orderId, prizeStatus: 'attached' }, data: { prizeStatus: 'pending', orderId: null } })
}

// 訂單出貨或面交完成：附上的獎品一起標成已寄出
export async function shipOrderPokePrizes(tx: Prisma.TransactionClient, orderId: number, now: Date) {
    await tx.pokeHole.updateMany({ where: { orderId, prizeStatus: 'attached' }, data: { prizeStatus: 'shipped', resolvedAt: now } })
}

// ---------- 前台 ----------

type PublicBoardSource = PokeBoard & { prizes: PokePrize[], holes: Pick<PokeHole, 'position' | 'prizeId' | 'pokedAt'>[] }
const publicBoardInclude = {
    prizes: { orderBy: { sort: 'asc' as const } },
    holes: { where: { pokedAt: { not: null } }, select: { position: true, prizeId: true, pokedAt: true }, orderBy: { position: 'asc' as const } },
}

// 只回已戳開的洞（位置與開出什麼）與剩餘獎品數，不回任何還沒戳的洞的內容，也不回站長用的名稱；最後一洞獎的虛擬洞只算進剩餘數量與最近開出
function toPublicBoard(board: PublicBoardSource): PublicPokeBoard {
    const all = board.holes.map(hole => ({ position: hole.position, prizeId: hole.prizeId }))
    const opened = all.filter(hole => hole.position >= 0)
    return {
        id: board.id,
        title: board.title,
        description: board.description,
        posterUrl: board.posterUrl,
        holeCount: board.holeCount,
        perUserLimit: board.perUserLimit,
        status: board.status as PokeBoardStatus,
        openedAt: board.openedAt?.toISOString() ?? null,
        prizes: toPublicPokePrizes(board.prizes, all),
        opened,
        recentWins: pickRecentPokeWins(board.holes),
    }
}

// 前台顯示的盤：開放中的那一盤，沒有的話顯示最近結束的一盤（讓大家看開獎結果、等下一盤）；準備中的不顯示
async function findDisplayBoard(client: Db = prisma): Promise<PublicBoardSource | null> {
    return await client.pokeBoard.findFirst({ where: { status: 'open' }, include: publicBoardInclude })
        ?? await client.pokeBoard.findFirst({ where: { status: 'closed' }, orderBy: { closedAt: 'desc' }, include: publicBoardInclude })
}

// 洞洞樂頁的資料：功能沒開放時不回盤面（頁面回 404）；所有訪客相同，走短時間的公開快取（每戳一洞就清）
export async function getPokePageData(): Promise<PokePageData> {
    return await getCachedPublicData(POKE_BOARD_CACHE_KEY, loadPokePageData, POKE_BOARD_CACHE_MAX_AGE_MS)
}

// 主選單紅點：開放中的盤快戳完了，而且大獎還在
export async function getPokeNavStatus(): Promise<PokeNavStatus> {
    const { board } = await getPokePageData()
    return { almostDone: isPokeNavDotOn(board) }
}

async function loadPokePageData(): Promise<PokePageData> {
    const settings = await loadPokeSettings()
    if (!settings.enabled) return { board: null, spendPerChance: null }
    const board = await findDisplayBoard()
    return { board: board ? toPublicBoard(board) : null, spendPerChance: settings.spendPerChance }
}

async function isEmailVerified(userId: string): Promise<boolean> {
    const [user] = await findGrantableAuthUsers([userId], [])
    return !!user?.email
}

export async function getMyPokeStatus(userId: string, boardId: number | null): Promise<MyPokeStatus> {
    const [[chance, pokedOnBoard], emailVerified] = await Promise.all([
        prisma.$transaction([
            prisma.pokeChance.findUnique({ where: { userId }, select: { balance: true } }),
            prisma.pokeHole.count({ where: { boardId: boardId ?? 0, userId, position: { gte: 0 } } }),
        ]),
        isEmailVerified(userId),
    ])
    return { balance: chance?.balance ?? 0, pokedOnBoard, emailVerified }
}

// 頭像選單顯示剩幾次：回傳查詢讓會員摘要併進同一個 $transaction
export function myPokeChanceQuery(userId: string) {
    return prisma.pokeChance.findUnique({ where: { userId }, select: { balance: true } })
}

// 會員戳中的獎品（我的禮物頁），新的在前
export async function listMyPokeWins(userId: string): Promise<MyPokeWin[]> {
    const holes = await prisma.pokeHole.findMany({
        where: { userId, prizeId: { not: null }, pokedAt: { not: null } },
        include: { prize: true, board: { select: { title: true } }, order: { select: { orderNo: true } } },
        orderBy: { pokedAt: 'desc' },
        take: 100,
    })
    const now = new Date()
    return holes.map(hole => ({
        holeId: hole.id,
        boardTitle: hole.board.title,
        tier: hole.prize?.tier ?? '',
        name: hole.prize?.name ?? '',
        type: (hole.prize?.type ?? 'physical') as PokePrizeType,
        status: getPokeWinDisplayStatus((hole.prizeStatus ?? 'granted') as PokeWinStatus, hole.prize?.redeemBy ?? null, now),
        redeemBy: hole.prize?.redeemBy?.toISOString() ?? null,
        redeemNote: hole.prize?.redeemNote ?? '',
        orderNo: hole.order?.orderNo ?? null,
        pokedAt: hole.pokedAt!.toISOString(),
        resolvedAt: hole.resolvedAt?.toISOString() ?? null,
    }))
}

// 自動發獎：券與套件在同一個交易裡鎖住再發（限量、券的狀態讀最新的）；發不出去時記成待站長處理，不讓戳洞失敗
async function grantPrize(tx: Prisma.TransactionClient, prize: PokePrize, user: { id: string, email: string }, boardTitle: string) {
    if (prize.type === 'coupon') {
        const couponId = prize.couponId ?? 0
        await lockCoupon(tx, couponId)
        const coupon = await tx.coupon.findUnique({ where: { id: couponId } })
        const issue = getCouponGrantIssue(coupon)
        if (issue) return { status: 'issue' as const, issue, kitGiftId: null, lastBox: false }
        const owned = await tx.couponGrant.count({ where: { couponId, userId: user.id } })
        if (owned) return { status: 'issue' as const, issue: '會員已經有這張券，請另外補償', kitGiftId: null, lastBox: false }
        await tx.couponGrant.create({ data: { couponId, userId: user.id, email: user.email } })
        return { status: 'granted' as const, issue: null, kitGiftId: null, lastBox: false }
    }
    if (prize.type === 'kit') {
        const slug = prize.kitSlug ?? ''
        if (!findKit(slug)) return { status: 'issue' as const, issue: '套件已下架，請另外補償', kitGiftId: null, lastBox: false }
        const { remaining } = await lockKitStock(tx, slug)
        if (remaining === 0) return { status: 'issue' as const, issue: '套件已送完，請調高限量後另外送出或補償', kitGiftId: null, lastBox: false }
        const gift = await tx.digitalKitGift.create({ data: { kitSlug: slug, userId: user.id, email: user.email, message: `在洞洞樂「${boardTitle}」戳中${prize.tier}！` }, select: { id: true } })
        return { status: 'granted' as const, issue: null, kitGiftId: gift.id, lastBox: remaining === 1 }
    }
    return { status: getInitialPokeWinStatus('physical'), issue: null, kitGiftId: null, lastBox: false }
}

// 戳中實體獎品寄通知信（收件者是會員登入帳號的 Email）：提醒下一筆訂單會一起寄出，失敗只記錄
async function sendPokePrizeMail(email: string, boardTitle: string, prize: PokePrize) {
    const { public: { siteUrl } } = useRuntimeConfig()
    const mail = buildPokePrizeMail({
        brand: await getMailBrand(), boardTitle, tier: prize.tier, name: prize.name, redeemBy: prize.redeemBy, redeemNote: prize.redeemNote,
        shopUrl: `${siteUrl}/shop`, giftsUrl: `${siteUrl}/User/Gifts`,
    })
    await sendUserMails([email], mail)
}

// 會員戳洞：整個流程在一個交易裡
// 先鎖「這位會員」讓同一人的戳洞依序進行（次數、每人上限不會被連點繞過），再用條件式更新搶下這個洞（同時有人戳同一洞只有一個成功），扣次數、發獎；最後一洞戳完自動結束這一盤
export async function pokeHole(event: H3Event, user: { id: string }, rawPosition: unknown): Promise<PokeResult> {
    const settings = await loadPokeSettings()
    if (!settings.enabled) throw createError({ statusCode: 404, message: '洞洞樂目前沒有開放' })
    const board = await prisma.pokeBoard.findFirst({ where: { status: 'open' }, include: { prizes: true } })
    if (!board) throw createError({ statusCode: 409, message: '目前沒有開放中的盤面，請重新整理' })
    const position = typeof rawPosition === 'number' && Number.isInteger(rawPosition) ? rawPosition : -1
    if (position < 0 || position >= board.holeCount) throw createError({ statusCode: 400, message: '請選擇要戳的洞' })
    const [authUser] = await findGrantableAuthUsers([user.id], [])
    if (!authUser?.email) throw createError({ statusCode: 403, message: '請先完成 Email 驗證才能戳洞' })
    const member = { id: authUser.id, email: authUser.email }

    const result = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext(${`poke-user:${user.id}`}))`
        const chance = await tx.pokeChance.findUnique({ where: { userId: user.id }, select: { balance: true } })
        const pokedOnBoard = await tx.pokeHole.count({ where: { boardId: board.id, userId: user.id, position: { gte: 0 } } })
        const blocker = getPokeBlocker({ balance: chance?.balance ?? 0, pokedOnBoard, emailVerified: true }, board.perUserLimit)
        if (blocker) throw createError({ statusCode: 409, message: blocker })

        const now = new Date()
        const claimed = await tx.pokeHole.updateMany({
            where: { boardId: board.id, position, pokedAt: null, board: { status: 'open' } },
            data: { userId: user.id, email: member.email, pokedAt: now },
        })
        if (!claimed.count) throw createError({ statusCode: 409, message: '這個洞剛剛被別人戳開了，換一個吧' })
        const hole = await tx.pokeHole.findUniqueOrThrow({ where: { boardId_position: { boardId: board.id, position } } })
        await addChances(tx, user.id, -1, { reason: 'poke', holeId: hole.id })

        //開盤後加碼的獎可能比一開始讀到的盤面新，找不到時在交易裡再讀一次
        const prize = hole.prizeId === null ? null : board.prizes.find(item => item.id === hole.prizeId) ?? await tx.pokePrize.findUnique({ where: { id: hole.prizeId } })
        let grant: Awaited<ReturnType<typeof grantPrize>> | null = null
        if (prize) {
            grant = await grantPrize(tx, prize, member, board.title)
            await tx.pokeHole.update({ where: { id: hole.id }, data: { prizeStatus: grant.status, issue: grant.issue, kitGiftId: grant.kitGiftId } })
        }
        const left = await tx.pokeHole.count({ where: { boardId: board.id, pokedAt: null } })
        //戳開最後一洞：這一盤結束，有最後一洞獎就另外發給這個人（記成虛擬洞，之後的發獎狀態、隨訂單寄出都跟一般中獎一樣）
        let last: { prize: PokePrize, grant: Awaited<ReturnType<typeof grantPrize>> } | null = null
        const closed = left ? 0 : (await tx.pokeBoard.updateMany({ where: { id: board.id, status: 'open' }, data: { status: 'closed', closedAt: now } })).count
        if (closed) {
            await lockLastPrize(tx, board.id)
            const lastPrize = await tx.pokePrize.findFirst({ where: { boardId: board.id, isLastHole: true } })
            if (lastPrize) {
                const lastHole = await tx.pokeHole.create({ data: { boardId: board.id, position: POKE_LAST_HOLE_POSITION, prizeId: lastPrize.id, userId: user.id, email: member.email, pokedAt: now } })
                const lastGrant = await grantPrize(tx, lastPrize, member, board.title)
                await tx.pokeHole.update({ where: { id: lastHole.id }, data: { prizeStatus: lastGrant.status, issue: lastGrant.issue, kitGiftId: lastGrant.kitGiftId } })
                last = { prize: lastPrize, grant: lastGrant }
            }
        }
        const updated = await tx.pokeBoard.findUniqueOrThrow({ where: { id: board.id }, include: publicBoardInclude })
        const balance = (await tx.pokeChance.findUniqueOrThrow({ where: { userId: user.id }, select: { balance: true } })).balance
        return { prize, grant, last, balance, board: toPublicBoard(updated) }
    }, KIT_STOCK_LOCK_TRANSACTION)

    //盤面變了：清快取並通知其他人；送出套件會改到剩下的盒數：買就送宣傳要更新，送完時節慶禮與商店的售完標示也要更新
    const grants = [result.grant, result.last?.grant].filter(grant => !!grant?.kitGiftId)
    const kitCacheKeys = !grants.length ? [] : grants.some(grant => grant!.lastBox) ? ['kit-promotions', FESTIVAL_GIFTS_CACHE_KEY, SHOP_KITS_CACHE_KEY] : ['kit-promotions']
    await Promise.all([
        notifyPokeBoardChanged(kitCacheKeys),
        ...[result.prize, result.last?.prize].map(prize => prize?.type === 'physical' ? sendPokePrizeMail(member.email, board.title, prize) : undefined),
    ])
    const toPublic = (prize: PokePrize | null) => prize ? result.board.prizes.find(item => item.id === prize.id) ?? null : null
    const publicPrize = toPublic(result.prize)
    const lastPublic = result.last ? toPublic(result.last.prize) : null
    return {
        position,
        prize: publicPrize,
        status: result.grant?.status ?? null,
        kitGiftId: result.grant?.kitGiftId ?? null,
        lastPrize: result.last && lastPublic ? { prize: lastPublic, status: result.last.grant.status, kitGiftId: result.last.grant.kitGiftId } : null,
        balance: result.balance,
        board: result.board,
    }
}
