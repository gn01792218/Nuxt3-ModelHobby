import { serverSupabaseUser } from '#supabase/server'
import type { H3Event } from 'h3'

// 站長 email 只放在 server 端的 runtimeConfig（不在 public），前端一律透過 /api/auth/owner 取得判斷結果
export async function isOwnerRequest(event: H3Event): Promise<boolean> {
  const user = await serverSupabaseUser(event).catch(() => null)
  const { ownerEmail } = useRuntimeConfig()
  return !!ownerEmail && !!user?.email && user.email === ownerEmail
}

export async function requireOwner(event: H3Event) {
  if (!(await isOwnerRequest(event))) {
    throw createError({ statusCode: 403, statusMessage: 'Forbidden' })
  }
}
