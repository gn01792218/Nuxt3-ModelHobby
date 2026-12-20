<template>
    <div class="relative">
        <canvas ref="canvas" class="block h-auto w-full" role="img" :aria-label="alt" />
        <p v-if="failed" class="absolute inset-0 flex items-center justify-center bg-steel-950/70 text-xs text-steel-200">預覽載入失敗</p>
    </div>
</template>

<script setup lang="ts">
import { WatermarkMode, type WatermarkPosition, type WatermarkSetting } from '~/types/watermark'
import { drawWatermark, loadImageElement, type WatermarkMark } from '~/utils/watermarkCanvas'

// 浮水印預覽：把圖片縮小畫進 canvas 再疊上浮水印，跟實際合成用同一套繪製；只供畫面顯示，不匯出
const props = withDefaults(defineProps<{
    src: string
    setting: WatermarkSetting
    position: WatermarkPosition
    logoSrc?: string //後台選了還沒上傳的 Logo（object URL），優先於設定裡的 Logo
    maxWidth?: number //預覽解析度，畫面寬度由外層決定
    alt?: string
}>(), { maxWidth: 480, alt: '浮水印預覽' })

const { getMark } = useWatermark()
const canvas = ref<HTMLCanvasElement | null>(null)
const failed = ref(false)
const imageCache = new Map<string, Promise<HTMLImageElement>>()
let drawId = 0

function loadCached(src: string) {
    //載入失敗不留在快取，下次重畫時重試
    if (!imageCache.has(src)) imageCache.set(src, loadImageElement(src).catch((error) => { imageCache.delete(src); throw error }))
    return imageCache.get(src)!
}

function loadMark(): Promise<WatermarkMark | null> {
    if (props.logoSrc && props.setting.mode === WatermarkMode.Logo) return loadCached(props.logoSrc)
    return getMark(props.setting, false)
}

async function draw() {
    const id = ++drawId
    try {
        const [image, mark] = await Promise.all([loadCached(props.src), loadMark()])
        //較晚開始的繪製已經完成或進行中，丟掉這次的結果
        if (id !== drawId || !canvas.value) return
        const scale = Math.min(1, props.maxWidth / image.naturalWidth)
        const width = Math.round(image.naturalWidth * scale)
        const height = Math.round(image.naturalHeight * scale)
        canvas.value.width = width
        canvas.value.height = height
        const ctx = canvas.value.getContext('2d')!
        ctx.drawImage(image, 0, 0, width, height)
        if (mark) drawWatermark(ctx, width, height, mark, props.setting, props.position)
        failed.value = false
    } catch {
        if (id === drawId) failed.value = true
    }
}

onMounted(draw)
watch(() => [props.src, props.setting, props.position, props.logoSrc, props.maxWidth], draw, { deep: true })
</script>
