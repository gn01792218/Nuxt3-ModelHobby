import type { KitDecal } from '~/types/digitalKit'

// 水貼圖案畫到 canvas（瀏覽器端）：水貼紙縮圖與 3D 貼圖共用；圖案只來自套件定義的結構化設定
const DECAL_TEXTURE_HEIGHT = 256

export function createKitDecalCanvas(decal: KitDecal, height = DECAL_TEXTURE_HEIGHT): HTMLCanvasElement {
    const canvas = document.createElement('canvas')
    canvas.height = height
    canvas.width = Math.round(height * decal.aspect)
    const ctx = canvas.getContext('2d')
    if (ctx) drawKitDecal(ctx, decal, canvas.width, canvas.height)
    return canvas
}

function starPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, outer: number, inner: number) {
    ctx.beginPath()
    for (let index = 0; index < 10; index++) {
        const radius = index % 2 ? inner : outer
        const angle = -Math.PI / 2 + (index * Math.PI) / 5
        ctx.lineTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius)
    }
    ctx.closePath()
}

export function drawKitDecal(ctx: CanvasRenderingContext2D, decal: KitDecal, width: number, height: number) {
    const art = decal.art
    const unit = Math.min(width, height)
    ctx.clearRect(0, 0, width, height)
    ctx.lineJoin = 'round'
    switch (art.kind) {
        case 'text': {
            ctx.font = `900 ${Math.round(height * 0.72)}px "Arial Black", "Helvetica Neue", Arial, sans-serif`
            ctx.textAlign = 'center'
            ctx.textBaseline = 'middle'
            //字太寬時縮到放得下
            const measured = ctx.measureText(art.text).width
            const scale = Math.min(1, (width * 0.9) / Math.max(1, measured))
            ctx.save()
            ctx.translate(width / 2, height / 2 + height * 0.04)
            ctx.scale(scale, scale)
            if (art.outline) {
                ctx.lineWidth = height * 0.1
                ctx.strokeStyle = art.outline
                ctx.strokeText(art.text, 0, 0)
            }
            ctx.fillStyle = art.color
            ctx.fillText(art.text, 0, 0)
            ctx.restore()
            break
        }
        case 'stripes': {
            ctx.save()
            ctx.beginPath()
            ctx.rect(0, 0, width, height)
            ctx.clip()
            ctx.fillStyle = art.colors[1]
            ctx.fillRect(0, 0, width, height)
            ctx.fillStyle = art.colors[0]
            const step = height * 0.7
            for (let x = -height; x < width + height; x += step * 2) {
                ctx.beginPath()
                ctx.moveTo(x, height)
                ctx.lineTo(x + step, height)
                ctx.lineTo(x + step + height, 0)
                ctx.lineTo(x + height, 0)
                ctx.closePath()
                ctx.fill()
            }
            ctx.restore()
            break
        }
        case 'star': {
            starPath(ctx, width / 2, height / 2 + unit * 0.03, unit * 0.47, unit * 0.2)
            if (art.outline) {
                ctx.lineWidth = unit * 0.06
                ctx.strokeStyle = art.outline
                ctx.stroke()
            }
            ctx.fillStyle = art.color
            ctx.fill()
            break
        }
        case 'roundel': {
            art.colors.forEach((color, index) => {
                ctx.beginPath()
                ctx.arc(width / 2, height / 2, (unit / 2) * (1 - index / art.colors.length) * 0.96, 0, Math.PI * 2)
                ctx.fillStyle = color
                ctx.fill()
            })
            break
        }
        case 'chevron': {
            ctx.strokeStyle = art.color
            ctx.lineWidth = height * 0.16
            ctx.lineCap = 'butt'
            for (let index = 0; index < 3; index++) {
                const y = height * (0.22 + index * 0.26)
                ctx.beginPath()
                ctx.moveTo(width * 0.08, y)
                ctx.lineTo(width / 2, y + height * 0.2)
                ctx.lineTo(width * 0.92, y)
                ctx.stroke()
            }
            break
        }
        case 'heart': {
            const s = unit / 2
            ctx.save()
            ctx.translate(width / 2, height / 2 + s * 0.12)
            ctx.beginPath()
            ctx.moveTo(0, s * 0.75)
            ctx.bezierCurveTo(-s * 1.1, s * 0.05, -s * 0.85, -s * 0.85, 0, -s * 0.38)
            ctx.bezierCurveTo(s * 0.85, -s * 0.85, s * 1.1, s * 0.05, 0, s * 0.75)
            ctx.fillStyle = art.color
            ctx.fill()
            ctx.restore()
            break
        }
    }
}
