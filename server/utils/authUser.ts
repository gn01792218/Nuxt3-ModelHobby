import type { H3Event } from 'h3'
import { serverSupabaseUser } from '#supabase/server'
import { memoizeInContext } from '@/server/utils/requestMemo'

export type RequestUser = NonNullable<Awaited<ReturnType<typeof serverSupabaseUser>>>

const REQUEST_USER_KEY = 'authUser'

// 目前請求的登入者：一律用 getUser 向 Supabase 驗證 token（不只解碼 cookie），結果（含未登入的 null）快取在 event.context，同一請求的 requireOwner、requireUser 等不再重複驗證
// server 端取登入者一律呼叫這裡，不要直接用 serverSupabaseUser
export function getRequestUser(event: H3Event): Promise<RequestUser | null> {
    return memoizeInContext(event.context, REQUEST_USER_KEY, () => serverSupabaseUser(event).catch(() => null))
}
