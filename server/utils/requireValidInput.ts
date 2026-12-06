import type { InputResult } from '~/utils/modelInput'

// 欄位白名單檢查（utils/modelInput.ts）不通過時回 400，帶出給使用者看的中文訊息
export function requireValidInput<T>(result: InputResult<T>): T {
    if (result.error !== undefined) throw createError({ statusCode: 400, message: result.error })
    return result.data as T
}

// Prisma 找不到要更新/刪除的資料（P2025）時轉成 404，其他錯誤照常拋出
export function rethrowNotFound(error: unknown, message: string): never {
    if ((error as { code?: string })?.code === 'P2025') throw createError({ statusCode: 404, message })
    throw error
}
