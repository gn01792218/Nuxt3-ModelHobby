import type { DigitalKit } from '~/types/digitalKit'

// 產品封繪排版：漸層底＋放射光芒＋完成品圖（3D 模型拍的透明底圖）＋標題、系列編號、特色標示、零件數與難度星等
// 由 scripts/kit-box-art.mjs 在無頭瀏覽器裡呼叫，輸出靜態圖檔；這裡只用 Canvas 2D，不依賴 Three.js

export const KIT_BOX_ART_SIZE = { width: 1200, height: 900 } as const
// 完成品圖的建議尺寸（拍 3D 模型時用）
export const KIT_BOX_ART_MODEL_SIZE = { width: 1000, height: 900 } as const

const FONT = '"Noto Sans TC", "Microsoft JhengHei", "PingFang TC", "Heiti TC", sans-serif'

type BoxArtKit = Pick<DigitalKit, 'title' | 'difficulty' | 'boxArt' | 'parts'>

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
    ctx.beginPath()
    ctx.moveTo(x + radius, y)
    ctx.arcTo(x + width, y, x + width, y + height, radius)
    ctx.arcTo(x + width, y + height, x, y + height, radius)
    ctx.arcTo(x, y + height, x, y, radius)
    ctx.arcTo(x, y, x + width, y, radius)
    ctx.closePath()
}

function starPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, outer: number) {
    const inner = outer * 0.45
    ctx.beginPath()
    for (let index = 0; index < 10; index++) {
        const radius = index % 2 ? inner : outer
        const angle = -Math.PI / 2 + (index * Math.PI) / 5
        const x = cx + Math.cos(angle) * radius
        const y = cy + Math.sin(angle) * radius
        if (index) ctx.lineTo(x, y)
        else ctx.moveTo(x, y)
    }
    ctx.closePath()
}

// 依寬度斷行：優先在空白處斷，單一段太長時逐字斷
export function wrapBoxArtText(text: string, maxWidth: number, measure: (value: string) => number): string[] {
    const lines: string[] = []
    let line = ''
    for (const token of text.split(/(\s+)/).filter(Boolean)) {
        if (!token.trim()) {
            if (line) line += token
            continue
        }
        if (measure((line + token).trim()) <= maxWidth) {
            line += token
            continue
        }
        if (line.trim()) lines.push(line.trim())
        line = ''
        if (measure(token) <= maxWidth) {
            line = token
            continue
        }
        //這一段本身就太長：逐字斷
        for (const char of token) {
            if (line && measure(line + char) > maxWidth) {
                lines.push(line)
                line = ''
            }
            line += char
        }
    }
    if (line.trim()) lines.push(line.trim())
    return lines
}

function outlinedText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, fill: string, stroke = 'rgba(15,15,15,0.85)', width = 8) {
    ctx.lineJoin = 'round'
    ctx.lineWidth = width
    ctx.strokeStyle = stroke
    ctx.strokeText(text, x, y)
    ctx.fillStyle = fill
    ctx.fillText(text, x, y)
}

export function drawKitBoxArt(canvas: HTMLCanvasElement, kit: BoxArtKit, model: CanvasImageSource): HTMLCanvasElement {
    const { width: W, height: H } = KIT_BOX_ART_SIZE
    canvas.width = W
    canvas.height = H
    const ctx = canvas.getContext('2d')
    if (!ctx) return canvas
    const { colors } = kit.boxArt

    //底色
    const background = ctx.createLinearGradient(0, 0, 0, H)
    background.addColorStop(0, colors.top)
    background.addColorStop(1, colors.bottom)
    ctx.fillStyle = background
    ctx.fillRect(0, 0, W, H)

    //放射光芒（以完成品為中心）
    const [cx, cy] = [780, 470]
    ctx.save()
    ctx.globalAlpha = 0.16
    ctx.fillStyle = colors.burst
    const rays = 28
    for (let index = 0; index < rays; index += 2) {
        const from = (index / rays) * Math.PI * 2
        const to = ((index + 1) / rays) * Math.PI * 2
        ctx.beginPath()
        ctx.moveTo(cx, cy)
        ctx.arc(cx, cy, 1400, from, to)
        ctx.closePath()
        ctx.fill()
    }
    ctx.restore()
    const glow = ctx.createRadialGradient(cx, cy, 40, cx, cy, 520)
    glow.addColorStop(0, 'rgba(255,255,255,0.32)')
    glow.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, W, H)

    //完成品
    const modelWidth = 940
    const modelHeight = modelWidth * (KIT_BOX_ART_MODEL_SIZE.height / KIT_BOX_ART_MODEL_SIZE.width)
    ctx.drawImage(model, W - modelWidth + 30, H - modelHeight - 10, modelWidth, modelHeight)

    //左下斜帶：數位組裝模型＋零件數
    ctx.fillStyle = colors.accent
    ctx.beginPath()
    ctx.moveTo(0, H - 200)
    ctx.lineTo(600, H - 200)
    ctx.lineTo(540, H - 128)
    ctx.lineTo(0, H - 128)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = colors.burst
    ctx.fillRect(0, H - 120, 520, 8)
    ctx.font = `900 34px ${FONT}`
    ctx.textBaseline = 'middle'
    outlinedText(ctx, `數位組裝模型・${kit.parts.length} 個零件`, 48, H - 164, '#ffffff', 'rgba(0,0,0,0.35)', 6)

    //難度
    ctx.font = `900 30px ${FONT}`
    outlinedText(ctx, '難度', 48, H - 62, '#ffffff')
    for (let index = 0; index < 5; index++) {
        starPath(ctx, 142 + index * 44, H - 64, 19)
        ctx.lineWidth = 5
        ctx.strokeStyle = 'rgba(15,15,15,0.85)'
        ctx.stroke()
        ctx.fillStyle = index < kit.difficulty ? colors.burst : 'rgba(255,255,255,0.28)'
        ctx.fill()
    }

    //標頭：系列名稱與編號
    ctx.textBaseline = 'alphabetic'
    ctx.font = `800 24px ${FONT}`
    ctx.fillStyle = colors.burst
    ctx.fillText('DIGITAL MODEL KIT', 50, 72)
    ctx.font = `900 30px ${FONT}`
    const badgeWidth = ctx.measureText(kit.boxArt.seriesNo).width + 32
    roundRect(ctx, 48, 88, badgeWidth, 46, 10)
    ctx.fillStyle = colors.accent
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.fillText(kit.boxArt.seriesNo, 64, 122)

    //標題（太長自動換行）
    ctx.font = `900 66px ${FONT}`
    const titleLines = wrapBoxArtText(kit.title, 560, value => ctx.measureText(value).width)
    let y = 214
    for (const line of titleLines) {
        outlinedText(ctx, line, 48, y, '#ffffff', 'rgba(15,15,15,0.9)', 12)
        y += 76
    }
    ctx.font = `800 34px ${FONT}`
    outlinedText(ctx, kit.boxArt.tagline, 50, y - 14, colors.burst, 'rgba(15,15,15,0.85)', 8)

    //特色標示
    ctx.font = `800 26px ${FONT}`
    let featureY = y + 30
    for (const feature of kit.boxArt.features) {
        const textWidth = ctx.measureText(feature).width
        roundRect(ctx, 48, featureY, textWidth + 56, 46, 23)
        ctx.fillStyle = 'rgba(255,255,255,0.92)'
        ctx.fill()
        starPath(ctx, 74, featureY + 23, 10)
        ctx.fillStyle = colors.accent
        ctx.fill()
        ctx.fillStyle = '#1c1c1c'
        ctx.fillText(feature, 92, featureY + 33)
        featureY += 58
    }

    //外框
    ctx.lineWidth = 4
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'
    roundRect(ctx, 14, 14, W - 28, H - 28, 18)
    ctx.stroke()
    return canvas
}
