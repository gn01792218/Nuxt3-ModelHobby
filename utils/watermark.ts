import { WatermarkFont, WatermarkMode, WatermarkPosition, type Watermark, type WatermarkSetting } from "~/types/watermark"

// 數值欄位的範圍：normalize 時夾在範圍內，後台表單的滑桿也用同一份
export const WATERMARK_RANGES = {
  tileGap: { min: 0, max: 300 },
  scale: { min: 5, max: 100 },
  opacity: { min: 5, max: 100 },
  rotation: { min: -180, max: 180 },
  margin: { min: 0, max: 20 },
} as const satisfies Partial<Record<keyof WatermarkSetting, { min: number; max: number }>>

export const WATERMARK_TEXT_MAX_LENGTH = 50

export const DEFAULT_WATERMARK_SETTING: WatermarkSetting = {
  mode: WatermarkMode.Text,
  text: '',
  textColor: '#ffffff',
  fontFamily: WatermarkFont.Sans,
  fontBold: true,
  logoUrl: '',
  position: WatermarkPosition.BottomRight,
  tile: false,
  tileGap: 80,
  scale: 25,
  opacity: 60,
  rotation: 0,
  margin: 3,
}

// 浮水印 Logo 上傳時的檔名前綴；Logo 網址只接受這個前綴的檔案，刪除浮水印時才不會刪到其他功能的圖
export const WATERMARK_LOGO_FILE_PREFIX = 'watermark_logo'

export function isWatermarkLogoUrl(url: string): boolean {
  return (getR2FileName(url) ?? '').startsWith(`${WATERMARK_LOGO_FILE_PREFIX}_modelId_`)
}

// 加過浮水印的圖片檔名帶這個標記（接在檔名前綴後面），用來判斷不能再加一次
export const WATERMARK_FILE_MARK = '_wm'

const COLOR_PATTERN = /^#[0-9a-f]{6}$/i
const URL_MAX_LENGTH = 500

function pickEnum<T extends string>(values: T[], input: unknown, fallback: T): T {
  return values.includes(input as T) ? input as T : fallback
}

function clampInt(input: unknown, range: { min: number; max: number }, fallback: number): number {
  const value = Number(input)
  if (input === null || input === '' || !Number.isFinite(value)) return fallback
  return Math.min(range.max, Math.max(range.min, Math.round(value)))
}

// 從任意輸入（表單、request body、DB 資料）取出浮水印設定，不合法的值退回預設值、數值夾在範圍內
export function normalizeWatermarkSetting(input?: Partial<Record<keyof WatermarkSetting, unknown>> | null): WatermarkSetting {
  const d = DEFAULT_WATERMARK_SETTING
  const color = typeof input?.textColor === 'string' ? input.textColor.trim() : ''
  return {
    mode: pickEnum(Object.values(WatermarkMode), input?.mode, d.mode),
    text: typeof input?.text === 'string' ? input.text.replace(/\s+/g, ' ').trim() : '',
    textColor: COLOR_PATTERN.test(color) ? color.toLowerCase() : d.textColor,
    fontFamily: pickEnum(Object.values(WatermarkFont), input?.fontFamily, d.fontFamily),
    fontBold: typeof input?.fontBold === 'boolean' ? input.fontBold : d.fontBold,
    logoUrl: typeof input?.logoUrl === 'string' ? input.logoUrl.trim() : '',
    position: normalizeWatermarkPosition(input?.position, d.position),
    tile: typeof input?.tile === 'boolean' ? input.tile : d.tile,
    tileGap: clampInt(input?.tileGap, WATERMARK_RANGES.tileGap, d.tileGap),
    scale: clampInt(input?.scale, WATERMARK_RANGES.scale, d.scale),
    opacity: clampInt(input?.opacity, WATERMARK_RANGES.opacity, d.opacity),
    rotation: clampInt(input?.rotation, WATERMARK_RANGES.rotation, d.rotation),
    margin: clampInt(input?.margin, WATERMARK_RANGES.margin, d.margin),
  }
}

export function normalizeWatermarkPosition(input: unknown, fallback = DEFAULT_WATERMARK_SETTING.position): WatermarkPosition {
  return pickEnum(Object.values(WatermarkPosition), input, fallback)
}

// 儲存前檢查，回傳錯誤訊息，合法時回傳 null；目前模式需要的內容（文字或 Logo）沒填時仍可儲存，只是不能加浮水印
export function validateWatermarkSetting(input: WatermarkSetting): string | null {
  const setting = normalizeWatermarkSetting(input)
  if (setting.text.length > WATERMARK_TEXT_MAX_LENGTH) return `浮水印文字最多 ${WATERMARK_TEXT_MAX_LENGTH} 字`
  if (setting.logoUrl && (setting.logoUrl.length > URL_MAX_LENGTH || !/^https:\/\//.test(setting.logoUrl) || !isWatermarkLogoUrl(setting.logoUrl))) return 'Logo 網址不正確'
  return null
}

// 目前模式的內容有填（文字模式有文字、Logo 模式有上傳 Logo）才能替圖片加浮水印
export function isWatermarkReady(setting?: WatermarkSetting | null): boolean {
  if (!setting) return false
  return setting.mode === WatermarkMode.Text ? setting.text !== '' : setting.logoUrl !== ''
}

// 浮水印可存多組；名稱必填、不可重複（重複由 DB unique 擋）
export const WATERMARK_MAX_COUNT = 20
export const WATERMARK_NAME_MAX_LENGTH = 30

export function normalizeWatermarkName(input: unknown): string {
  return typeof input === 'string' ? input.replace(/\s+/g, ' ').trim() : ''
}

// 合法時回傳 null
export function validateWatermarkName(name: string): string | null {
  if (!name) return '請輸入浮水印名稱'
  if (name.length > WATERMARK_NAME_MAX_LENGTH) return `浮水印名稱最多 ${WATERMARK_NAME_MAX_LENGTH} 字`
  return null
}

// 不跟既有名稱重複的名稱：base 沒被用過就直接用，否則接上「 2」「 3」…；超過長度上限時截短 base
export function getUniqueWatermarkName(base: string, existingNames: string[]): string {
  const names = new Set(existingNames)
  for (let i = 1; ; i++) {
    const suffix = i === 1 ? '' : ` ${i}`
    const name = `${base.slice(0, WATERMARK_NAME_MAX_LENGTH - suffix.length)}${suffix}`
    if (!names.has(name)) return name
  }
}

// DB 資料轉成前端用的浮水印（只取需要的欄位、樣式經過 normalize）
export function toWatermark(input: { id: number; name: string; isDefault: boolean } & Partial<Record<keyof WatermarkSetting, unknown>>): Watermark {
  return { id: input.id, name: input.name, isDefault: input.isDefault, ...normalizeWatermarkSetting(input) }
}

// 預設的那組；資料異常沒有任何一組標記預設時退回第一組
export function getDefaultWatermark(watermarks: Watermark[]): Watermark | null {
  return watermarks.find(watermark => watermark.isDefault) ?? watermarks[0] ?? null
}

// 上傳時每張圖實際使用的浮水印：選了且內容可用就用選的，否則用預設，預設內容沒填就用第一組可用的；都沒有回傳 null
export function resolveWatermark(watermarks: Watermark[], selectedId: number | null): Watermark | null {
  const ready = watermarks.filter(isWatermarkReady)
  const selected = selectedId === null ? undefined : ready.find(watermark => watermark.id === selectedId)
  return selected ?? ready.find(watermark => watermark.isDefault) ?? ready[0] ?? null
}

// R2 網址最後一段檔名；只接受英數、底線、連字號、點組成的檔名，其他回傳 null
export function getR2FileName(url: string): string | null {
  const fileName = url.split(/[?#]/)[0].split('/').pop() ?? ''
  return /^[A-Za-z0-9_.-]+$/.test(fileName) ? fileName : null
}

// 取回 R2 原檔用的 key：網址最後一段，檔名有空白、中文等字元也接受（新檔一律用安全的新檔名上傳），
// 但必須是單層檔名（不含斜線，取不到 trash/ 等其他前綴）、不含控制字元、不是 . 或 ..、長度有上限
const R2_OBJECT_KEY_MAX_LENGTH = 300
export function getR2ObjectKey(url: string): string | null {
  const key = url.split(/[?#]/)[0].split('/').pop() ?? ''
  return isSafeR2ObjectKey(key) ? key : null
}
export function isSafeR2ObjectKey(key: string): boolean {
  // eslint-disable-next-line no-control-regex
  return !!key && key !== '.' && key !== '..' && key.length <= R2_OBJECT_KEY_MAX_LENGTH && !/[/\\\u0000-\u001f\u007f]/.test(key)
}

export function isWatermarkedImage(url: string): boolean {
  return (getR2FileName(url) ?? '').includes(`${WATERMARK_FILE_MARK}_modelId_`)
}

// 上傳檔名前綴：加浮水印的圖接上標記
export function getWatermarkFileNameTitle(fileNameTitle: string, watermarked: boolean): string {
  return watermarked ? `${fileNameTitle}${WATERMARK_FILE_MARK}` : fileNameTitle
}

export interface WatermarkLayoutInput {
  imageWidth: number
  imageHeight: number
  markWidth: number //浮水印素材（文字圖或 Logo）的原始寬高，用來算比例
  markHeight: number
  setting: WatermarkSetting
  position: WatermarkPosition
}

export interface WatermarkLayout {
  width: number //浮水印繪製寬高（旋轉前）
  height: number
  centers: { x: number; y: number }[] //每個浮水印的中心點，平鋪時有多個
}

const MAX_TILE_COUNT = 2000

// 計算浮水印在圖片上的大小與位置：大小、邊距、間距都以圖片尺寸的比例計算，縮圖預覽與實際圖片的結果一致
export function computeWatermarkLayout(input: WatermarkLayoutInput): WatermarkLayout {
  const { imageWidth: W, imageHeight: H, markWidth, markHeight, setting, position } = input
  if (W <= 0 || H <= 0 || markWidth <= 0 || markHeight <= 0) return { width: 0, height: 0, centers: [] }
  const width = W * setting.scale / 100
  const height = width * markHeight / markWidth
  //旋轉後的外框大小，用來貼齊邊緣與排平鋪間距
  const rad = setting.rotation * Math.PI / 180
  const boxW = Math.abs(width * Math.cos(rad)) + Math.abs(height * Math.sin(rad))
  const boxH = Math.abs(width * Math.sin(rad)) + Math.abs(height * Math.cos(rad))

  if (setting.tile) {
    let stepX = boxW * (1 + setting.tileGap / 100)
    let stepY = boxH * (1 + setting.tileGap / 100)
    //數量會超過上限時（浮水印很小、間距很小、圖片很長）等比放大間距，仍然蓋滿整張圖，不會只排到一半
    while ((W / stepX + 4) * (H / stepY + 4) > MAX_TILE_COUNT) {
      stepX *= 1.1
      stepY *= 1.1
    }
    const centers: { x: number; y: number }[] = []
    //從圖片外側一格開始排，奇數列錯開半格，邊緣也會被蓋到
    for (let row = -1; row * stepY - stepY / 2 < H + stepY; row++) {
      const offset = Math.abs(row % 2) === 1 ? stepX / 2 : 0
      for (let x = -stepX + offset; x - stepX / 2 < W + stepX; x += stepX) {
        centers.push({ x, y: row * stepY })
      }
    }
    return { width, height, centers }
  }

  const margin = Math.min(W, H) * setting.margin / 100
  const [vertical, horizontal] = splitPosition(position)
  const x = horizontal === 'left' ? margin + boxW / 2 : horizontal === 'right' ? W - margin - boxW / 2 : W / 2
  const y = vertical === 'top' ? margin + boxH / 2 : vertical === 'bottom' ? H - margin - boxH / 2 : H / 2
  return { width, height, centers: [{ x, y }] }
}

function splitPosition(position: WatermarkPosition): ['top' | 'middle' | 'bottom', 'left' | 'center' | 'right'] {
  const vertical = position.startsWith('top') ? 'top' : position.startsWith('bottom') ? 'bottom' : 'middle'
  const horizontal = position.endsWith('left') ? 'left' : position.endsWith('right') ? 'right' : 'center'
  return [vertical, horizontal]
}

// 九宮格選單的顯示順序與名稱
export const WATERMARK_POSITION_OPTIONS: { value: WatermarkPosition; label: string }[] = [
  { value: WatermarkPosition.TopLeft, label: '左上' },
  { value: WatermarkPosition.Top, label: '上方' },
  { value: WatermarkPosition.TopRight, label: '右上' },
  { value: WatermarkPosition.Left, label: '左側' },
  { value: WatermarkPosition.Center, label: '置中' },
  { value: WatermarkPosition.Right, label: '右側' },
  { value: WatermarkPosition.BottomLeft, label: '左下' },
  { value: WatermarkPosition.Bottom, label: '下方' },
  { value: WatermarkPosition.BottomRight, label: '右下' },
]
