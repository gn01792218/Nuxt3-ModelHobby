import { type WatermarkPosition, type WatermarkSetting } from "~/types/watermark"
import { computeWatermarkLayout } from "~/utils/watermark"

// 浮水印的 canvas 繪製（只在瀏覽器執行）：後台預覽、表單縮圖預覽與實際合成都走同一份，結果一致
// 文字先畫成一張高解析度的透明底圖，之後跟 Logo 一樣依圖片寬度等比縮放

export type WatermarkMark = HTMLCanvasElement | HTMLImageElement

const TEXT_MARK_FONT_SIZE = 160

export function createTextMark(setting: WatermarkSetting): HTMLCanvasElement | null {
  if (!setting.text) return null
  const font = `${setting.fontBold ? 'bold ' : ''}${TEXT_MARK_FONT_SIZE}px ${setting.fontFamily}`
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  ctx.font = font
  const padding = TEXT_MARK_FONT_SIZE * 0.1
  canvas.width = Math.ceil(ctx.measureText(setting.text).width + padding * 2)
  canvas.height = Math.ceil(TEXT_MARK_FONT_SIZE * 1.3)
  //改了 canvas 尺寸後狀態會重設，要重新指定字型
  ctx.font = font
  ctx.fillStyle = setting.textColor
  ctx.textBaseline = 'middle'
  ctx.fillText(setting.text, padding, canvas.height / 2)
  return canvas
}

function markSize(mark: WatermarkMark) {
  return mark instanceof HTMLImageElement
    ? { width: mark.naturalWidth, height: mark.naturalHeight }
    : { width: mark.width, height: mark.height }
}

export function drawWatermark(ctx: CanvasRenderingContext2D, imageWidth: number, imageHeight: number, mark: WatermarkMark, setting: WatermarkSetting, position: WatermarkPosition) {
  const { width: markWidth, height: markHeight } = markSize(mark)
  const layout = computeWatermarkLayout({ imageWidth, imageHeight, markWidth, markHeight, setting, position })
  ctx.save()
  ctx.globalAlpha = setting.opacity / 100
  for (const center of layout.centers) {
    ctx.save()
    ctx.translate(center.x, center.y)
    ctx.rotate(setting.rotation * Math.PI / 180)
    ctx.drawImage(mark, -layout.width / 2, -layout.height / 2, layout.width, layout.height)
    ctx.restore()
  }
  ctx.restore()
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('圖片載入失敗'))
    img.src = src
  })
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise(resolve => canvas.toBlob(resolve, type, quality))
}

// 把浮水印合成進圖片，回傳新的圖片檔；瀏覽器不支援輸出 webp 時改用 jpeg（server 收到後一律轉成 webp）
export async function renderWatermarkedBlob(source: Blob, mark: WatermarkMark, setting: WatermarkSetting, position: WatermarkPosition): Promise<Blob> {
  const url = URL.createObjectURL(source)
  try {
    const img = await loadImageElement(url)
    const canvas = document.createElement('canvas')
    canvas.width = img.naturalWidth
    canvas.height = img.naturalHeight
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(img, 0, 0)
    drawWatermark(ctx, canvas.width, canvas.height, mark, setting, position)
    const webp = await canvasToBlob(canvas, 'image/webp', 0.92)
    if (webp?.type === 'image/webp') return webp
    const jpeg = await canvasToBlob(canvas, 'image/jpeg', 0.92)
    if (!jpeg) throw new Error('浮水印合成失敗')
    return jpeg
  } finally {
    URL.revokeObjectURL(url)
  }
}
