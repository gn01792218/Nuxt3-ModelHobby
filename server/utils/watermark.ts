import { prisma } from '@/server/utils/prisma'
import { normalizeWatermarkName, normalizeWatermarkSetting, validateWatermarkName, validateWatermarkSetting } from '~/utils/watermark'

export const WATERMARK_NOT_FOUND = '找不到這個浮水印，可能已被刪除'

// 新增/修改浮水印的 request body：只取名稱與樣式欄位（isDefault 只能由設為預設 API 改），不合法回 400
export function parseWatermarkBody(body: unknown) {
    const input = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
    const name = normalizeWatermarkName(input.name)
    const setting = normalizeWatermarkSetting(input)
    const error = validateWatermarkName(name) ?? validateWatermarkSetting(setting)
    if (error) throw createError({ statusCode: 400, message: error })
    return { name, ...setting }
}

// 名稱重複（unique）轉成 409，其他錯誤照常拋出
export function rethrowDuplicateName(error: unknown): never {
    if ((error as { code?: string })?.code === 'P2002') throw createError({ statusCode: 409, message: '已經有同名的浮水印，請換一個名稱' })
    throw error
}

export function listWatermarks() {
    return prisma.watermark.findMany({ orderBy: { id: 'asc' } })
}
