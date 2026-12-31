import type { DigitalKit } from '~/types/digitalKit'
import { createKitDecalCanvas } from '~/utils/kitDecalArt'

// 水貼紙縮圖（canvas 畫好轉成圖片網址），只在瀏覽器掛載後產生；水貼面板與 3D 畫面底部的水貼列共用
export function useKitDecalThumbnails(kit: () => DigitalKit) {
    const thumbnails = ref<Record<string, string>>({})
    onMounted(() => {
        thumbnails.value = Object.fromEntries(kit().decals.map(decal => [decal.id, createKitDecalCanvas(decal, 96).toDataURL()]))
    })
    return thumbnails
}
