import { StorageBucket } from '~/types/storage'

// R2 廢圖清理：判斷規則集中在這裡，server 掃描與後台頁面共用
export const R2_TRASH_PREFIX = 'trash/'
export const R2_ORPHAN_GRACE_MS = 24 * 60 * 60 * 1000 //上傳不到 1 天的檔案不算廢圖：表單可能還開著、尚未存檔
export const R2_TRASH_RETENTION_MS = 30 * 24 * 60 * 60 * 1000 //移到垃圾區滿 30 天才能永久刪除
export const R2_CLEANUP_BATCH_LIMIT = 50 //一次移動/還原的檔案數上限，避免 serverless 函式逾時

export interface R2ObjectInfo {
    key: string
    size: number
    lastModified: string //ISO 字串
}

export interface R2CleanupItem {
    bucket: StorageBucket
    key: string
}

export interface R2CleanupObject extends R2ObjectInfo {
    bucket: StorageBucket
}

// 存進資料庫的掃描結果；是否滿 30 天會隨時間改變，不存，讀取時用 withTrashExpiry 重算
export interface R2CleanupSnapshot {
    orphans: R2CleanupObject[]
    trash: R2CleanupObject[]
    recentCount: number
}

// 前端傳來的 bucket 只接受既有的兩個（底線或連字號寫法都可），回傳 R2 實際的 bucket 名稱；其他一律回 null
export function resolveR2BucketName(input: unknown): string | null {
    if (typeof input !== 'string') return null
    const bucket = Object.values(StorageBucket).find(value => value === input || value.replaceAll('_', '-') === input)
    return bucket ? bucket.replaceAll('_', '-') : null
}

export function toStorageBucket(input: unknown): StorageBucket | null {
    const r2Name = resolveR2BucketName(input)
    return Object.values(StorageBucket).find(value => value.replaceAll('_', '-') === r2Name) ?? null
}

export function isTrashKey(key: string): boolean {
    return key.startsWith(R2_TRASH_PREFIX)
}

export function toTrashKey(key: string): string {
    return `${R2_TRASH_PREFIX}${key}`
}

export function fromTrashKey(trashKey: string): string {
    return trashKey.slice(R2_TRASH_PREFIX.length)
}

// 檔名一般只含英數、底線、連字號、點；資料庫與描述 HTML 依這些以外的字元切成片段，比對整個檔名
const SAFE_KEY = /^[A-Za-z0-9_.-]+$/
const TOKEN_SEPARATOR = /[^A-Za-z0-9_.%-]+/

// 建立「檔名是否被資料庫引用」的判斷：寧可多留不可誤刪，含特殊字元的檔名退回全文包含比對
export function createReferenceMatcher(texts: (string | null | undefined)[]): (key: string) => boolean {
    const blob = texts.filter(Boolean).join('\n')
    const tokens = new Set<string>()
    for (const token of blob.split(TOKEN_SEPARATOR)) {
        if (!token) continue
        tokens.add(token)
        tokens.add(token.replace(/\.+$/, '')) //句尾的點
        if (token.includes('%')) {
            try { tokens.add(decodeURIComponent(token)) } catch { /* 不合法的編碼照原樣比對 */ }
        }
    }
    //網址可能只編碼了部分字元，另外用逐段解碼後的全文比對
    const decodedBlob = blob.replace(/(%[0-9A-Fa-f]{2})+/g, (encoded) => {
        try { return decodeURIComponent(encoded) } catch { return encoded }
    })
    return (key: string) => {
        if (SAFE_KEY.test(key)) return tokens.has(key)
        return blob.includes(key) || decodedBlob.includes(key) || blob.includes(encodeURIComponent(key))
    }
}

function isOlderThan(lastModified: string, ms: number, now: number): boolean {
    const time = new Date(lastModified).getTime()
    return Number.isFinite(time) && now - time >= ms
}

// 疑似廢圖：不在垃圾區、資料庫沒引用、上傳超過保護期；保護期內未被引用的只回傳數量
export function findOrphanObjects(objects: R2ObjectInfo[], isReferenced: (key: string) => boolean, now: number) {
    const orphans: R2ObjectInfo[] = []
    let recentCount = 0
    for (const object of objects) {
        if (isTrashKey(object.key) || isReferenced(object.key)) continue
        if (isOlderThan(object.lastModified, R2_ORPHAN_GRACE_MS, now)) orphans.push(object)
        else recentCount++
    }
    return { orphans, recentCount }
}

// 垃圾區檔案的 lastModified 就是移入時間（複製時重設）
export function isTrashExpired(lastModified: string, now: number): boolean {
    return isOlderThan(lastModified, R2_TRASH_RETENTION_MS, now)
}

export function withTrashExpiry(snapshot: R2CleanupSnapshot, now: number) {
    return { ...snapshot, trash: snapshot.trash.map(object => ({ ...object, expired: isTrashExpired(object.lastModified, now) })) }
}

export function getTrashPurgeDate(lastModified: string): Date {
    return new Date(new Date(lastModified).getTime() + R2_TRASH_RETENTION_MS)
}

export function formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export function getR2CleanupItemId(item: R2CleanupItem): string {
    return `${item.bucket}/${item.key}`
}

// 移動/還原請求的檔案清單：bucket 白名單、key 為字串、不可重複、筆數上限；trash 指定 key 是否必須在垃圾區
export function parseR2CleanupItems(body: unknown, { trash }: { trash: boolean }): R2CleanupItem[] | string {
    const items = (body as { items?: unknown })?.items
    if (!Array.isArray(items) || !items.length) return '請選擇檔案'
    if (items.length > R2_CLEANUP_BATCH_LIMIT) return `一次最多處理 ${R2_CLEANUP_BATCH_LIMIT} 個檔案`
    const result: R2CleanupItem[] = []
    const seen = new Set<string>()
    for (const item of items) {
        const bucket = toStorageBucket(item?.bucket)
        const key = item?.key
        if (!bucket || typeof key !== 'string' || !key || key.length > 512) return '檔案資料不正確'
        if (isTrashKey(key) !== trash || (trash && !fromTrashKey(key))) return '檔案資料不正確'
        const id = getR2CleanupItemId({ bucket, key })
        if (seen.has(id)) return '檔案重複'
        seen.add(id)
        result.push({ bucket, key })
    }
    return result
}
