import type { H3Event } from 'h3'
import { getRequestUser, type RequestUser } from '@/server/utils/authUser'
import { matchesOwnerEmail } from '~/utils/ownerEmail'

// 站長 email 只放在 server 端的 runtimeConfig（不在 public）；前端的 isOwner 由 SSR 算好帶過去，瀏覽器端換帳號時改問 /api/auth/owner
export async function isOwnerRequest(event: H3Event): Promise<boolean> {
  return !!(await getOwnerUser(event))
}

async function getOwnerUser(event: H3Event): Promise<RequestUser | null> {
  const user = await getRequestUser(event)
  return matchesOwnerEmail(user?.email, useRuntimeConfig().ownerEmail) ? user : null
}

// 回傳站長本人（已驗證），需要站長 id 的 API 直接用回傳值，不要再查一次登入者
export async function requireOwner(event: H3Event): Promise<RequestUser> {
  const user = await getOwnerUser(event)
  if (!user) throw createError({ statusCode: 403, statusMessage: 'Forbidden' })
  return user
}
