// 表單防機器人（前端蜂蜜罐）：真人看不到、不會填的隱藏欄位有值，或表單打開後太快送出，視為機器人
// 只能擋自動填表的簡單機器人；直接呼叫 Supabase API 的機器人要靠 Supabase CAPTCHA 才擋得住
export const BOT_MIN_FILL_MS = 2000

export function isLikelyBot(input: { honeypot: string, startedAt: number | null, now: number }): boolean {
  if (input.honeypot.trim() !== '') return true
  if (input.startedAt === null) return true
  return input.now - input.startedAt < BOT_MIN_FILL_MS
}
