import type { H3Event } from 'h3'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/server/utils/prisma'
import {
    getReservedModelOptions,
    isModelOptionKind,
    isReservedModelOption,
    MODEL_OPTION_KINDS,
    MODEL_OPTION_LABELS,
    sortModelOptionRows,
    type ModelOptionAdminData,
    type ModelOptionKind,
} from '~/utils/modelOption'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 各種類選項對應到模型的哪個欄位（模型存的是選項名稱字串）
export const MODEL_OPTION_FIELDS = { brand: 'brand', scale: 'scale', theme: 'theme' } as const satisfies Record<ModelOptionKind, string>

export function requireModelOptionKind(value: unknown): ModelOptionKind {
    if (!isModelOptionKind(value)) throw createError({ statusCode: 400, message: '選項種類不正確' })
    return value
}

// 路由參數的選項 id：不合法或不存在一律回 404
export async function requireModelOption(event: H3Event) {
    const id = parsePositiveInt(event.context.params?.id)
    const option = id ? await prisma.modelOption.findUnique({ where: { id } }) : null
    if (!option || !isModelOptionKind(option.kind)) throw createError({ statusCode: 404, message: '找不到這個選項，可能已被刪除' })
    return { ...option, kind: option.kind as ModelOptionKind }
}

// 交易內的選項鎖：選項的新增、改名、刪除、排序取獨佔鎖彼此排隊；模型新增／修改取共用鎖（彼此不互等），檢查選項到寫入模型之間不會有選項被改名或刪除
export async function lockModelOptions(tx: Prisma.TransactionClient, mode: 'exclusive' | 'shared' = 'exclusive') {
    if (mode === 'shared') await tx.$executeRaw`SELECT pg_advisory_xact_lock_shared(hashtext('model-option'))`
    else await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('model-option'))`
}

// 有取選項鎖的交易：等鎖（例如改名時更新大量模型）會算進交易時間，放寬 Prisma 預設的等連線 2 秒、交易 5 秒
export const MODEL_OPTION_TX_OPTIONS = { maxWait: 10000, timeout: 15000 } as const

// 交易逾時或等不到連線（P2028）時回 503 與中文訊息，其他錯誤照常拋出
export function rethrowTransactionBusy(error: unknown): never {
    if ((error as { code?: string })?.code === 'P2028') throw createError({ statusCode: 503, message: '系統忙碌中（可能正在更新模型選項），請稍後再試' })
    throw error
}

// 同種類已有同名選項（unique 衝突）時回 409，其他錯誤照常拋出
export function rethrowDuplicateOption(error: unknown, kind: ModelOptionKind, name: string): never {
    if ((error as { code?: string })?.code === 'P2002') throw createError({ statusCode: 409, message: `已經有「${name}」這個${MODEL_OPTION_LABELS[kind]}` })
    rethrowTransactionBusy(error)
}

// 模型新增／修改時，品牌、比例、題材只接受清單裡的選項或系統保留選項，避免寫進後台管不到的值（例如改名前就開著的表單把舊名稱存回去）
// current 為修改前的模型：值沒變時照常接受，不讓清單外的舊資料擋住其他欄位的修改；空值（未選）不檢查
// 要在寫入模型的同一個交易裡、取得共用鎖（lockModelOptions 的 shared）之後呼叫，tx 傳該交易
export async function requireKnownModelOptions(tx: Prisma.TransactionClient, data: Partial<Record<ModelOptionKind, string | null | undefined>>, current?: Partial<Record<ModelOptionKind, string | null>> | null) {
    const pending = MODEL_OPTION_KINDS
        .map(kind => ({ kind, name: data[kind] }))
        .filter((item): item is { kind: ModelOptionKind, name: string } =>
            !!item.name && item.name !== current?.[item.kind] && !isReservedModelOption(item.kind, item.name))
    if (!pending.length) return
    const found = await tx.modelOption.findMany({ where: { OR: pending }, select: { kind: true, name: true } })
    const missing = pending.find(item => !found.some(option => option.kind === item.kind && option.name === item.name))
    if (missing) {
        throw createError({ statusCode: 400, message: `${MODEL_OPTION_LABELS[missing.kind]}「${missing.name}」已不在選項清單中（可能剛被改名或刪除），請重新選擇` })
    }
}

// 後台管理用：所有選項（依排序）＋各自被幾筆模型使用，以及保留選項的使用數；寫入 API 成功後也回傳這份，前端直接替換
export async function loadModelOptionAdminData(): Promise<ModelOptionAdminData> {
    const [rows, ...usageGroups] = await prisma.$transaction([
        prisma.modelOption.findMany(),
        prisma.myModel.groupBy({ by: ['brand'], _count: { _all: true }, orderBy: { brand: 'asc' } }),
        prisma.myModel.groupBy({ by: ['scale'], _count: { _all: true }, orderBy: { scale: 'asc' } }),
        prisma.myModel.groupBy({ by: ['theme'], _count: { _all: true }, orderBy: { theme: 'asc' } }),
    ])
    const usage = Object.fromEntries(MODEL_OPTION_KINDS.map((kind, index) => {
        const field = MODEL_OPTION_FIELDS[kind]
        const groups = usageGroups[index] as { _count: { _all: number } }[]
        return [kind, new Map(groups.map(group => [(group as Record<string, unknown>)[field] as string | null, group._count._all]))]
    })) as Record<ModelOptionKind, Map<string | null, number>>

    const items = sortModelOptionRows(rows)
        .filter(row => isModelOptionKind(row.kind))
        .map(row => ({ id: row.id, kind: row.kind as ModelOptionKind, name: row.name, usageCount: usage[row.kind as ModelOptionKind].get(row.name) ?? 0 }))
    const reserved = Object.fromEntries(MODEL_OPTION_KINDS.map(kind => [
        kind,
        getReservedModelOptions(kind).map(option => ({ ...option, usageCount: usage[kind].get(option.name) ?? 0 })),
    ])) as ModelOptionAdminData['reserved']
    return { items, reserved }
}
