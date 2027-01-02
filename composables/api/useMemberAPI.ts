import type { AdminMember, AdminMemberDetail, MemberProfileInput, MemberSummary } from "~/types/member";
import type { CoinSummary } from "~/types/coin";
import useApiBase from "./useApiBase";

export default () => {
  const { fetchApiBase } = useApiBase()

  //會員：自己的暱稱與簡介（會員資料頁）；背景讀取傳 silent，失敗只回 null
  async function getMyProfile(silent = false) {
    return await fetchApiBase(`/api/me/profile`, "get", undefined, undefined, { silentError: silent }) as MemberProfileInput | null
  }
  //會員：頁首頭像選單一次要的資料（暱稱、未拆禮物數、節慶禮提示），背景讀取，失敗只回 null
  async function getMySummary() {
    return await fetchApiBase(`/api/me/summary`, "get", undefined, undefined, { silentError: true }) as MemberSummary | null
  }
  async function updateMyProfile(payload: MemberProfileInput) {
    return await fetchApiBase(`/api/me/profile`, "put", payload) as MemberProfileInput | null
  }
  //owner：會員管理
  async function getAdminMembers() {
    return await fetchApiBase(`/api/admin/members`, "get") as AdminMember[] | null
  }
  async function getAdminMemberDetail(userId: string) {
    return await fetchApiBase(`/api/admin/members/${encodeURIComponent(userId)}`, "get") as AdminMemberDetail | null
  }

  //owner：手動加減會員的模幣（delta 負數是扣除），回傳最新餘額與異動
  async function adjustMemberCoins(userId: string, delta: number, note: string) {
    return await fetchApiBase(`/api/admin/members/${encodeURIComponent(userId)}/coins`, "post", { delta, note }) as CoinSummary | null
  }

  return {
    getMyProfile,
    getMySummary,
    updateMyProfile,
    getAdminMembers,
    getAdminMemberDetail,
    adjustMemberCoins,
  }
}
