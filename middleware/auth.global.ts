import { useSupabaseToken } from '~/composables/useSupabaseToken'

export default defineNuxtRouteMiddleware(async (to) => {
  //每次換頁都確認站長身分（依登入者快取，未登入不打 API），讓 NavBar 等元件的 isOwner 跟著登入/登出更新
  const { ensureOwnerStatus } = useOwner()
  const isOwner = await ensureOwnerStatus()

  if (to.path.includes("MyModel")) {
    if (!isOwner) return navigateTo('/')
    return
  }

  if (to.path.includes("WishList")) {
    const token = useSupabaseToken()
    if (!token) {
      return navigateTo('/login')
    }
  }
})
