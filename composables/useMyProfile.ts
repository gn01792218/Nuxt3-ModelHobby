import useMemberAPI from "~/composables/api/useMemberAPI"
import type { MemberProfileInput } from "~/types/member"
import { getAccountName, getMemberDisplayName } from "~/utils/member"

// 登入會員自己的暱稱與簡介（全站共用一份）：頁首頭像選單與會員資料頁都讀這裡，存檔後頁首立刻更新
// 只在瀏覽器端讀取；換帳號或登出時清空
// 進行中的讀取（模組層級，只在瀏覽器端使用）：頁首與會員資料頁同時要讀時共用同一個請求
let inflight: { userId: string, promise: Promise<MemberProfileInput | null> } | null = null

export default () => {
  const { user } = useUser()
  const profile = useState<MemberProfileInput | null>('my-profile', () => null)
  const profileUserId = useState<string | null>('my-profile-user', () => null)
  const { getMyProfile } = useMemberAPI()

  //登入帳號帶的名稱（例如 Google 名稱），暱稱留白時顯示這個
  const accountName = computed(() => getAccountName(user.value?.user_metadata))
  const displayName = computed(() => getMemberDisplayName(profile.value?.name, accountName.value))

  // 讀取目前帳號的資料；同一個帳號已讀過就不重抓（force 強制重抓）。silent：背景讀取，失敗不跳通知
  async function loadProfile({ force = false, silent = false } = {}) {
    const userId = user.value?.id
    if (!userId) return null
    if (!force && profile.value && profileUserId.value === userId) return profile.value
    //同一個帳號已有請求在跑就等它（剛送出的請求就是最新資料，force 也不必再送一次）
    if (inflight?.userId !== userId) {
      const request = { userId, promise: getMyProfile(silent) }
      inflight = request
      request.promise.finally(() => { if (inflight === request) inflight = null })
    }
    const result = await inflight!.promise
    if (result && user.value?.id === userId) {
      profile.value = result
      profileUserId.value = userId
    }
    return result
  }

  function setProfile(value: MemberProfileInput) {
    profile.value = value
    profileUserId.value = user.value?.id ?? null
  }

  //換帳號或登出：清掉上一個帳號的資料
  function resetIfUserChanged() {
    if (profileUserId.value && profileUserId.value !== user.value?.id) {
      profile.value = null
      profileUserId.value = null
    }
  }

  return { profile, accountName, displayName, loadProfile, setProfile, resetIfUserChanged }
}
