import type { Creator, CreatorImageKind, CreatorInput } from "~/utils/creator";
import useApiBase from "./useApiBase";

export default () => {
  const { fetchApiBase, useFetchApi } = useApiBase()

  //頻道頁、作品頁的作者小卡：單一頻道的公開資料；lazy 不擋換頁，SSR 仍會等資料抓完；同一頁可能有多處呼叫，共用進行中的請求
  function usePublicCreator(slug: string) {
    return useFetchApi<Creator>(`/api/creators/slug/${encodeURIComponent(slug)}`, "get", undefined, { key: `creator-${slug}`, lazy: true, dedupe: 'defer', silentError: true })
  }
  // 後台編輯前讀最新的資料（寫入後公開快取會清掉，讀到的就是最新的）
  async function getCreator(slug: string) {
    return await fetchApiBase(`/api/creators/slug/${encodeURIComponent(slug)}`, "get") as Creator | null
  }
  async function saveCreator(id: number, payload: CreatorInput) {
    return await fetchApiBase(`/api/creators/${id}`, "put", payload) as Creator | null
  }
  async function uploadCreatorImage(kind: CreatorImageKind, file: Blob, fileName: string) {
    const form = new FormData()
    form.append("kind", kind)
    form.append("file", file, fileName)
    const result = await fetchApiBase(`/api/creators/image`, "post", form)
    return (result?.url as string | undefined) ?? null
  }
  // 儲存失敗時清掉剛上傳的圖：背景處理，失敗不通知（之後由圖片清理工具處理）
  async function deleteUnusedCreatorImages(urls: string[]) {
    if (!urls.length) return
    await fetchApiBase(`/api/creators/image`, "delete", { urls }, undefined, { silentError: true })
  }

  return { usePublicCreator, getCreator, saveCreator, uploadCreatorImage, deleteUnusedCreatorImages };
};
