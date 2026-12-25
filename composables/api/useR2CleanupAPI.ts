import type { R2CleanupItem, R2CleanupObject } from "~/utils/r2Cleanup";
import useApiBase from "./useApiBase";

export interface R2TrashObject extends R2CleanupObject {
  expired: boolean
}
export interface R2CleanupScanResult {
  orphans: R2CleanupObject[]
  trash: R2TrashObject[]
  recentCount: number
  scannedAt: string
}

// R2 廢圖清理（限站長）：只在後台頁面的瀏覽器端呼叫，不需要 SSR
export default () => {
  const { fetchApiBase } = useApiBase()

  // 上次的掃描結果：請求失敗回 null，從未掃描過回 { scan: null }
  async function getSavedR2Cleanup(): Promise<{ scan: R2CleanupScanResult | null } | null> {
    return await fetchApiBase(`/api/admin/r2-cleanup`, "get")
  }
  async function scanR2Cleanup(): Promise<R2CleanupScanResult | null> {
    return await fetchApiBase(`/api/admin/r2-cleanup/scan`, "post")
  }
  async function moveToTrash(items: R2CleanupItem[]): Promise<{ moved: number, skipped: number } | null> {
    return await fetchApiBase(`/api/admin/r2-cleanup/trash`, "post", { items })
  }
  async function restoreFromTrash(items: R2CleanupItem[]): Promise<{ restored: number, skipped: number } | null> {
    return await fetchApiBase(`/api/admin/r2-cleanup/restore`, "post", { items })
  }
  async function purgeExpiredTrash(): Promise<{ purged: number } | null> {
    return await fetchApiBase(`/api/admin/r2-cleanup/purge`, "post")
  }

  return {
    getSavedR2Cleanup,
    scanR2Cleanup,
    moveToTrash,
    restoreFromTrash,
    purgeExpiredTrash,
  }
}
