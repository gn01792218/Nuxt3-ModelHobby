import type { H3Event } from 'h3'
import { prisma } from '@/server/utils/prisma'
import {
    getReservedModelOptions,
    isModelOptionKind,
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

// 同種類已有同名選項（unique 衝突）時回 409，其他錯誤照常拋出
export function rethrowDuplicateOption(error: unknown, kind: ModelOptionKind, name: string): never {
    if ((error as { code?: string })?.code === 'P2002') throw createError({ statusCode: 409, message: `已經有「${name}」這個${MODEL_OPTION_LABELS[kind]}` })
    throw error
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
