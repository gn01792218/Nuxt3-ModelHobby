// 目前登入者是否為站長（owner）：決定是否顯示上架管理等 owner 限定功能，實際權限仍由 server 的 requireOwner 把關
// 站長 email 不在前端，改問 /api/auth/owner；結果依登入者 id 快取，換帳號（登入/登出）時才重新查詢
// ensureOwnerStatus 由全域路由守衛在每次換頁時呼叫，元件只需要讀 isOwner
export default () => {
  const { user } = useUser()
  const requestFetch = useRequestFetch() //SSR 時會帶上使用者的 cookie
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
    const result = await requestFetch<{ isOwner: boolean }>('/api/auth/owner').catch(() => ({ isOwner: false }))
    isOwner.value = !!result.isOwner
    checkedUserId.value = userId
    return isOwner.value
  }

  return {
    isOwner: readonly(isOwner),
    ensureOwnerStatus,
  }
}
