import type { AdminMember, AdminMemberDetail, MemberProfileInput } from "~/types/member";
import useApiBase from "./useApiBase";

export default () => {
  const { fetchApiBase } = useApiBase()

  //會員：自己的暱稱與簡介；頁首顯示名稱用的背景讀取傳 silent，失敗只回 null
  async function getMyProfile(silent = false) {
    return await fetchApiBase(`/api/me/profile`, "get", undefined, undefined, { silentError: silent }) as MemberProfileInput | null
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

  return {
    getMyProfile,
    updateMyProfile,
    getAdminMembers,
    getAdminMemberDetail,
  }
}
