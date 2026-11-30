// 解析路由參數/query 的 id：只接受正整數（含數字字串），其餘回傳 null，避免 NaN 丟給 Prisma 變成 500
export function parsePositiveInt(value: unknown): number | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null
  if (typeof value === 'string' && !/^\d+$/.test(value.trim())) return null
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null
}
