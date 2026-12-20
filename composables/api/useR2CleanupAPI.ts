import type { R2CleanupItem, R2ObjectInfo } from "~/utils/r2Cleanup";
import type { StorageBucket } from "~/types/storage";
import useApiBase from "./useApiBase";

export interface R2CleanupObject extends R2ObjectInfo {
  bucket: StorageBucket
}
export interface R2TrashObject extends R2CleanupObject {
  expired: boolean
}
export interface R2CleanupScanResult {
  orphans: R2CleanupObject[]
  trash: R2TrashObject[]
  recentCount: number
}

// R2 廢圖清理（限站長）：只有後台按下時才呼叫，不需要 SSR
export default () => {
  const { fetchApiBase } = useApiBase()

  async function scanR2Cleanup(): Promise<R2CleanupScanResult | null> {
    return await fetchApiBase(`/api/admin/r2-cleanup`, "get")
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
    scanR2Cleanup,
    moveToTrash,
    restoreFromTrash,
    purgeExpiredTrash,
  }
}
