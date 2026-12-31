import type { InputResult } from './modelInput'
import { isManagedImageUrl, MANAGED_IMAGE_URL_MAX_LENGTH, type ManagedImageSpec } from './managedImage'
import { richTextToPlainText, sanitizeDescriptionHtml } from './sanitizeDescriptionHtml'
import { parsePositiveInt } from './parsePositiveInt'

// 作者頻道（藝術家或團隊）：欄位、檢查與「完成作品的作者是誰」的判斷集中在這裡，前端與 server 共用
// 全部是公開資料（前台頻道頁會顯示），不要在這裡加只給站長看的欄位

export const CREATOR_IMAGE_KINDS = ['avatar', 'banner'] as const
export type CreatorImageKind = typeof CREATOR_IMAGE_KINDS[number]

export const CREATOR_LINK_PLATFORMS = [
  { key: 'instagram', label: 'Instagram', hosts: ['instagram.com'] },
  { key: 'facebook', label: 'Facebook', hosts: ['facebook.com', 'fb.com'] },
  { key: 'youtube', label: 'YouTube', hosts: ['youtube.com', 'youtu.be'] },
  { key: 'threads', label: 'Threads', hosts: ['threads.net', 'threads.com'] },
  { key: 'website', label: '個人網站', hosts: null },
] as const
export type CreatorLinkPlatform = typeof CREATOR_LINK_PLATFORMS[number]['key']
export type CreatorLinks = Partial<Record<CreatorLinkPlatform, string>>

// 卡片、作者名稱連結用的精簡資料（全站清單）
export interface CreatorSummary {
  id: number
  slug: string //網址代稱：/creator/<slug>
  name: string
  avatarUrl: string
  bannerUrl: string
}

// 頻道頁的完整資料
export interface Creator extends CreatorSummary {
  bio: string //富文本簡介（已清洗）
  links: CreatorLinks
}

export type CreatorInput = Omit<Creator, 'id'>

export const CREATOR_NAME_MAX_LENGTH = 30
export const CREATOR_SLUG_MAX_LENGTH = 40
export const CREATOR_BIO_MAX_LENGTH = 5000 //HTML 長度
export const CREATOR_LINK_MAX_LENGTH = 300
export const AUTHOR_NAME_MAX_LENGTH = 30

export const CREATOR_IMAGE_SPECS: Record<CreatorImageKind, ManagedImageSpec> = {
  avatar: { label: '頭像', hint: '顯示在頻道頁與創作者列表，會裁成正方形 400×400', width: 400, height: 400, fit: 'cover', format: 'webp' },
  banner: { label: '封面橫幅', hint: '頻道頁頂端的大圖，會裁成 1600×500（橫式 16:5）', width: 1600, height: 500, fit: 'cover', format: 'webp' },
}

export const CREATOR_IMAGE_FILE_PREFIX = 'creator'

export function getCreatorImageFilePrefix(kind: CreatorImageKind): string {
  return `${CREATOR_IMAGE_FILE_PREFIX}_${kind}_`
}

// 代稱：小寫英數字，可用 - 連接（不能開頭結尾或連續），出現在網址裡
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
export function isValidCreatorSlug(slug: string): boolean {
  return slug.length >= 2 && slug.length <= CREATOR_SLUG_MAX_LENGTH && SLUG_PATTERN.test(slug)
}

// 社群連結：一律 https，指定平台的網址要是該平台的網域（含子網域，例如 www.、m.）
export function isValidCreatorLink(platform: CreatorLinkPlatform, link: string): boolean {
  const config = CREATOR_LINK_PLATFORMS.find(item => item.key === platform)
  if (!config || link.length > CREATOR_LINK_MAX_LENGTH) return false
  try {
    const url = new URL(link)
    if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) return false
    if (!config.hosts) return true
    const host = url.hostname.toLowerCase()
    return config.hosts.some(allowed => host === allowed || host.endsWith(`.${allowed}`))
  } catch {
    return false
  }
}

// 頻道頁顯示的社群連結：依平台固定順序，只列有填的
export function getCreatorLinkItems(links: CreatorLinks): { key: CreatorLinkPlatform, label: string, url: string }[] {
  return CREATOR_LINK_PLATFORMS.filter(platform => links[platform.key]).map(platform => ({ key: platform.key, label: platform.label, url: links[platform.key]! }))
}

function readLine(value: unknown, label: string, maxLength: number, required: boolean): InputResult<string> {
  if (value !== undefined && value !== null && typeof value !== 'string') return { error: `${label}格式不正確` }
  const text = (value ?? '').replace(/[\u0000-\u001F\u007F]+/g, ' ').trim()
  if (required && !text) return { error: `請填寫${label}` }
  if (text.length > maxLength) return { error: `${label}最多 ${maxLength} 個字` }
  return { data: text }
}

function readImageUrl(value: unknown, kind: CreatorImageKind): InputResult<string> {
  if (value === undefined || value === null || value === '') return { data: '' }
  if (typeof value !== 'string' || value.length > MANAGED_IMAGE_URL_MAX_LENGTH || !isManagedImageUrl(getCreatorImageFilePrefix(kind), value)) {
    return { error: `${CREATOR_IMAGE_SPECS[kind].label}網址不正確` }
  }
  return { data: value }
}

// 站長儲存頻道的欄位白名單檢查（前端送出前與 server 共用）；簡介 HTML 清洗
export function parseCreatorInput(body: unknown): InputResult<CreatorInput> {
  const source = (body ?? {}) as Record<string, unknown>
  const name = readLine(source.name, '頻道名稱', CREATOR_NAME_MAX_LENGTH, true)
  if (name.error !== undefined) return name
  const slug = readLine(source.slug, '網址代稱', CREATOR_SLUG_MAX_LENGTH, true)
  if (slug.error !== undefined) return slug
  if (!isValidCreatorSlug(slug.data)) return { error: '網址代稱只能用小寫英文、數字與 -（至少 2 個字）' }
  const avatarUrl = readImageUrl(source.avatarUrl, 'avatar')
  if (avatarUrl.error !== undefined) return avatarUrl
  const bannerUrl = readImageUrl(source.bannerUrl, 'banner')
  if (bannerUrl.error !== undefined) return bannerUrl
  if (source.bio !== undefined && source.bio !== null && typeof source.bio !== 'string') return { error: '簡介格式不正確' }
  const bio = sanitizeDescriptionHtml(source.bio as string | null | undefined)
  if (bio.length > CREATOR_BIO_MAX_LENGTH) return { error: '簡介太長，請精簡內容' }

  const rawLinks = source.links ?? {}
  if (typeof rawLinks !== 'object' || Array.isArray(rawLinks)) return { error: '社群連結格式不正確' }
  const links: CreatorLinks = {}
  for (const platform of CREATOR_LINK_PLATFORMS) {
    const value = (rawLinks as Record<string, unknown>)[platform.key]
    const link = readLine(value, `${platform.label}連結`, CREATOR_LINK_MAX_LENGTH, false)
    if (link.error !== undefined) return link
    if (!link.data) continue
    if (!isValidCreatorLink(platform.key, link.data)) {
      return { error: platform.hosts ? `${platform.label}連結要是 https:// 開頭的 ${platform.hosts[0]} 網址` : `${platform.label}連結要是 https:// 開頭的網址` }
    }
    links[platform.key] = link.data
  }

  return { data: { name: name.data, slug: slug.data, avatarUrl: avatarUrl.data, bannerUrl: bannerUrl.data, bio, links } }
}

function readLinks(value: unknown): CreatorLinks {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const links: CreatorLinks = {}
  for (const platform of CREATOR_LINK_PLATFORMS) {
    const link = (value as Record<string, unknown>)[platform.key]
    if (typeof link === 'string' && isValidCreatorLink(platform.key, link)) links[platform.key] = link
  }
  return links
}

const text = (value: unknown) => typeof value === 'string' ? value : ''

// 資料庫的一筆轉成公開資料：明確挑欄位
export function toCreatorSummary(row: Record<string, unknown>): CreatorSummary {
  return { id: Number(row.id), slug: text(row.slug), name: text(row.name), avatarUrl: text(row.avatarUrl), bannerUrl: text(row.bannerUrl) }
}

export function toCreator(row: Record<string, unknown>): Creator {
  return { ...toCreatorSummary(row), bio: sanitizeDescriptionHtml(text(row.bio)), links: readLinks(row.links) }
}

// 換掉或移除後不再使用的舊圖網址（只回傳頻道自己上傳的圖），儲存成功後刪除
export function getReplacedCreatorImageUrls(before: Pick<Creator, 'avatarUrl' | 'bannerUrl'>, after: Pick<Creator, 'avatarUrl' | 'bannerUrl'>): string[] {
  const pairs: [CreatorImageKind, string, string][] = [
    ['avatar', before.avatarUrl, after.avatarUrl],
    ['banner', before.bannerUrl, after.bannerUrl],
  ]
  return pairs.filter(([kind, oldUrl, newUrl]) => oldUrl && oldUrl !== newUrl && isManagedImageUrl(getCreatorImageFilePrefix(kind), oldUrl)).map(([, oldUrl]) => oldUrl)
}

// ===== 完成作品的作者 =====

export interface FinishInfoAuthorFields {
  creatorId?: number | null //作者頻道
  authorName?: string | null //沒有頻道的作者名稱
}

export interface ResolvedAuthor {
  name: string
  creator: CreatorSummary | null //null：沒有頻道，只顯示名稱
}

// 預設頻道：清單已依排序排好，取第一個
export function getDefaultCreator(creators: CreatorSummary[]): CreatorSummary | null {
  return creators[0] ?? null
}

// 完成作品的作者：有選頻道用頻道 → 有填名稱只顯示名稱 → 都沒有用預設頻道；連預設頻道都沒有回傳 null（不顯示作者）
export function resolveFinishInfoAuthor(info: FinishInfoAuthorFields | null | undefined, creators: CreatorSummary[]): ResolvedAuthor | null {
  const creator = info?.creatorId ? creators.find(item => item.id === info.creatorId) : undefined
  if (creator) return { name: creator.name, creator }
  const name = info?.authorName?.trim()
  if (name) return { name, creator: null }
  const fallback = getDefaultCreator(creators)
  return fallback ? { name: fallback.name, creator: fallback } : null
}

// 卡片上顯示的作者：跟封面照一樣取第一筆完成作品
export function getModelCoverAuthor(model: { finish_infos?: FinishInfoAuthorFields[] }, creators: CreatorSummary[]): ResolvedAuthor | null {
  return resolveFinishInfoAuthor(model.finish_infos?.[0], creators)
}

// 模型所有完成作品的作者（去掉重複，依完成作品順序）；沒有完成作品時是預設頻道
export function getModelAuthors(model: { finish_infos?: FinishInfoAuthorFields[] }, creators: CreatorSummary[]): ResolvedAuthor[] {
  const infos = model.finish_infos?.length ? model.finish_infos : [null]
  const seen = new Set<string>()
  const authors: ResolvedAuthor[] = []
  for (const info of infos) {
    const author = resolveFinishInfoAuthor(info, creators)
    if (!author) continue
    const key = author.creator ? `creator:${author.creator.id}` : `name:${author.name}`
    if (seen.has(key)) continue
    seen.add(key)
    authors.push(author)
  }
  return authors
}

export function formatAuthorNames(authors: ResolvedAuthor[]): string {
  return authors.map(author => author.name).join('、')
}

// 標題最多列出幾位創作者，超過改寫「A 等 N 位」，避免搜尋結果的標題被截斷
export const TITLE_MAX_AUTHORS = 2

// 名稱接上創作者（頁面標題與分享文字用）：「名稱 by A、B」，超過 TITLE_MAX_AUTHORS 位寫「名稱 by A 等 3 位」；沒有作者時只回名稱
export function withAuthorNames(name: string, authors: ResolvedAuthor[]): string {
  if (!authors.length) return name
  const names = authors.length > TITLE_MAX_AUTHORS ? `${authors[0].name} 等 ${authors.length} 位` : formatAuthorNames(authors)
  return `${name} by ${names}`
}

// 頻道的作品：有完成照、且作者是這個頻道的完成作品至少一筆
export function isCreatorModel(model: { finish_infos?: (FinishInfoAuthorFields & { gallery?: string[] })[] }, creatorId: number, creators: CreatorSummary[]): boolean {
  return (model.finish_infos ?? []).some(info => !!info.gallery?.length && resolveFinishInfoAuthor(info, creators)?.creator?.id === creatorId)
}

// 完成資訊寫入 API 的作者欄位：選了頻道就不存名稱；名稱去掉控制字元、限長度；空白存 null（顯示預設頻道）
export function parseFinishInfoAuthor(body: unknown): InputResult<{ creatorId: number | null, authorName: string | null }> {
  const source = (body ?? {}) as Record<string, unknown>
  let creatorId: number | null = null
  if (source.creatorId !== undefined && source.creatorId !== null && source.creatorId !== '') {
    creatorId = parsePositiveInt(source.creatorId)
    if (!creatorId) return { error: '創作者頻道格式不正確' }
  }
  const name = readLine(source.authorName, '創作者名稱', AUTHOR_NAME_MAX_LENGTH, false)
  if (name.error !== undefined) return name
  return { data: { creatorId, authorName: creatorId ? null : (name.data || null) } }
}

// 簡介摘要：去掉 HTML 取前 maxLength 字，超過補「…」；沒有簡介回空字串
export function getCreatorBioExcerpt(bio: string, maxLength: number): string {
  const text = richTextToPlainText(bio)
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text
}

// 頻道頁的搜尋描述：簡介摘要 120 字，沒有簡介時用預設句子
export function getCreatorSeoDescription(creator: Pick<Creator, 'name' | 'bio'>): string {
  return getCreatorBioExcerpt(creator.bio, 120) || `${creator.name}的模型完成作品與介紹。`
}

type CreatorWorkModel = { id: number, finish_infos: (FinishInfoAuthorFields & { gallery?: string[], finished_date?: Date | string | null })[] }

// 頻道的作品清單（isCreatorModel），最新完成的排前面；excludeModelId 排除正在看的那一件
export function getCreatorWorks<T extends CreatorWorkModel>(models: T[], creatorId: number, creators: CreatorSummary[], excludeModelId?: number): T[] {
  const finishedTime = (model: T) => new Date(model.finish_infos[0]?.finished_date ?? 0).getTime()
  return models
    .filter(model => model.id !== excludeModelId && isCreatorModel(model, creatorId, creators))
    .sort((a, b) => finishedTime(b) - finishedTime(a))
}
