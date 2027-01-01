import type { InputResult } from './modelInput'
import { MANAGED_IMAGE_URL_MAX_LENGTH, isManagedImageUrl } from './managedImage'
import { sanitizeDescriptionHtml } from './sanitizeDescriptionHtml'
import {
  CREATOR_BIO_MAX_LENGTH,
  CREATOR_IMAGE_SPECS,
  CREATOR_LINK_MAX_LENGTH,
  CREATOR_LINK_PLATFORMS,
  CREATOR_NAME_MAX_LENGTH,
  CREATOR_SLUG_MAX_LENGTH,
  getCreatorImageFilePrefix,
  isValidCreatorLink,
  isValidCreatorSlug,
  readCreatorTextLine,
  toCreatorSummary,
  type Creator,
  type CreatorImageKind,
  type CreatorInput,
  type CreatorLinks,
} from './creator'

// 作者頻道的輸入檢查與完整資料轉換：會清洗簡介 HTML（用到 sanitize-html），只給 server 與站長的編輯表單用；
// 前台卡片、作者名稱只 import utils/creator.ts，不要把這裡的函式搬回去（會把清洗套件帶進全站主程式）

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
  const name = readCreatorTextLine(source.name, '頻道名稱', CREATOR_NAME_MAX_LENGTH, true)
  if (name.error !== undefined) return name
  const slug = readCreatorTextLine(source.slug, '網址代稱', CREATOR_SLUG_MAX_LENGTH, true)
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
    const link = readCreatorTextLine(value, `${platform.label}連結`, CREATOR_LINK_MAX_LENGTH, false)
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

// 頻道頁的完整資料：簡介再清洗一次、連結只留合法的
export function toCreator(row: Record<string, unknown>): Creator {
  return { ...toCreatorSummary(row), bio: sanitizeDescriptionHtml(text(row.bio)), links: readLinks(row.links) }
}
