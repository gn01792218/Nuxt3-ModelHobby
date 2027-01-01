import { matchesOwnerEmail } from '~/utils/ownerEmail'

// 目前登入者是否為站長（owner）：決定是否顯示賣場管理等 owner 限定功能，實際權限仍由 server 的 requireOwner 把關
// SSR 時直接在 server 比對：登入者由 @nuxtjs/supabase 的 server plugin 用 getUser 驗證過，站長 email 讀 server 端 runtimeConfig，不另外打 /api/auth/owner；只有布林值隨 payload 帶到瀏覽器
// 瀏覽器端換帳號（登入/登出）時才問 /api/auth/owner；結果依登入者 id 快取
// ensureOwnerStatus 由全域路由守衛在每次換頁時呼叫，元件只需要讀 isOwner
export default () => {
  const { user } = useUser()
  const requestFetch = useRequestFetch()
  const isOwner = useState<boolean>('is-owner', () => false)
  const checkedUserId = useState<string | null>('is-owner-checked-user-id', () => null)

  async function ensureOwnerStatus(): Promise<boolean> {
    const userId = user.value?.id ?? null
    if (!userId) {
      isOwner.value = false
      checkedUserId.value = null
      return false
    }
    if (checkedUserId.value === userId) return isOwner.value
    if (import.meta.server) {
      isOwner.value = matchesOwnerEmail(user.value?.email, useRuntimeConfig().ownerEmail)
    } else {
      const result = await requestFetch<{ isOwner: boolean }>('/api/auth/owner').catch(() => ({ isOwner: false }))
      isOwner.value = !!result.isOwner
    }
    checkedUserId.value = userId
    return isOwner.value
  }

  return {
    isOwner: readonly(isOwner),
    ensureOwnerStatus,
  }
}
