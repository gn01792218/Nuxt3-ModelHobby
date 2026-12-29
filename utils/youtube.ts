// YouTube 影片：資料庫只存 11 碼影片 ID，不存網址或 iframe 語法；播放用 youtube.com/embed（nocookie 網域帶不到登入狀態，常被機器人驗證擋住無法播放）

// 每筆資料最多可掛幾支影片
export const MAX_VIDEOS = 10

const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/
const YOUTUBE_HOSTS = new Set(['youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com'])

export function isYouTubeVideoId(value: unknown): value is string {
    return typeof value === 'string' && VIDEO_ID_PATTERN.test(value)
}

// 從使用者貼上的內容取出影片 ID：接受 watch、youtu.be、shorts、embed、live 網址或直接貼 ID，其他一律回 null
export function parseYouTubeVideoId(input: string): string | null {
    const text = input.trim()
    if (isYouTubeVideoId(text)) return text

    let url: URL
    try {
        url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`)
    } catch {
        return null
    }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null

    const host = url.hostname.toLowerCase().replace(/^www\./, '')
    const segments = url.pathname.split('/').filter(Boolean)
    let id: string | null | undefined
    if (host === 'youtu.be') id = segments[0]
    else if (YOUTUBE_HOSTS.has(host)) {
        if (segments[0] === 'watch') id = url.searchParams.get('v')
        else if (['shorts', 'embed', 'live', 'v'].includes(segments[0])) id = segments[1]
    }
    return isYouTubeVideoId(id) ? id : null
}

// 寫入 API 的影片欄位白名單：只留合法影片 ID、去重複、最多 MAX_VIDEOS 支
export function toYouTubeVideoIds(value: unknown): string[] {
    if (!Array.isArray(value)) return []
    return [...new Set(value.filter(isYouTubeVideoId))].slice(0, MAX_VIDEOS)
}

// 影片縮圖（YouTube 每支影片都有 hqdefault，480x360）
export function getYouTubeThumbnailUrl(id: string) {
    return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
}

// 點擊後才載入的播放器網址：自動播放、播完只推薦同頻道影片
export function getYouTubeEmbedUrl(id: string) {
    return `https://www.youtube.com/embed/${id}?autoplay=1&rel=0&playsinline=1`
}

export function getYouTubeWatchUrl(id: string) {
    return `https://www.youtube.com/watch?v=${id}`
}
