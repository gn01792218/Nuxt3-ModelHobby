import { useSupabaseToken } from '~/composables/useSupabaseToken'

export default defineNuxtRouteMiddleware(async (to) => {
  //每次換頁都確認站長身分（依登入者快取，未登入不打 API），讓 NavBar 等元件的 isOwner 跟著登入/登出更新
  const { ensureOwnerStatus } = useOwner()
  const { user } = useUser()
  const isOwner = await ensureOwnerStatus()

  //站長頁面：未登入先去登入、登入後回原頁（例如從通知信連結進來）；已登入但不是站長回首頁
  if (isOwnerOnlyPath(to.path)) {
    if (isOwner) return
    if (!user.value) return navigateTo(getLoginRoute(to.fullPath))
    return navigateTo('/')
  }

  if (isMemberOnlyPath(to.path)) {
    const token = useSupabaseToken()
    if (!token) {
      return navigateTo(getLoginRoute(to.fullPath))
    }
  }
})
