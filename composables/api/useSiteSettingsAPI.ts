import type { SiteImageKind, SiteSettings, SiteSettingsInput } from "~/utils/siteSetting";
import useApiBase from "./useApiBase";

export default () => {
  const { fetchApiBase } = useApiBase()

  // 後台編輯前讀最新的設定（寫入後公開快取會清掉，讀到的就是最新的）
  async function getSiteSettings() {
    return await fetchApiBase(`/api/site-settings`, "get") as SiteSettings | null
  }
  async function saveSiteSettings(payload: SiteSettingsInput) {
    return await fetchApiBase(`/api/site-settings`, "put", payload) as SiteSettings | null
  }
  async function uploadSiteImage(kind: SiteImageKind, file: Blob, fileName: string) {
    const form = new FormData()
    form.append("kind", kind)
    form.append("file", file, fileName)
    const result = await fetchApiBase(`/api/site-settings/image`, "post", form)
    return (result?.url as string | undefined) ?? null
  }
  // 儲存失敗時清掉剛上傳的圖：背景處理，失敗不通知（之後由圖片清理工具處理）
  async function deleteUnusedSiteImages(urls: string[]) {
    if (!urls.length) return
    await fetchApiBase(`/api/site-settings/image`, "delete", { urls }, undefined, { silentError: true })
  }

  return {
    getSiteSettings,
    saveSiteSettings,
    uploadSiteImage,
    deleteUnusedSiteImages,
  };
};
