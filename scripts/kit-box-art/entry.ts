import { KitScene } from '~/composables/useKitScene'
import { listKits } from '~/server/kits'
import { KIT_BOX_ART_MODEL_SIZE, drawKitBoxArt } from '~/utils/kitBoxArt'
import { createInitialKitProgress, gateKey } from '~/utils/digitalKit'

// 產品封繪：在無頭瀏覽器裡用每盒套件的 3D 模型（封繪設定的塗裝、姿勢、水貼）拍完成品，排版後把 PNG 寫進頁面讓 scripts/kit-box-art.mjs 讀出
const results: Record<string, string> = {}
for (const kit of listKits()) {
    const container = document.createElement('div')
    container.style.cssText = `width:${KIT_BOX_ART_MODEL_SIZE.width + 200}px;height:${KIT_BOX_ART_MODEL_SIZE.height + 200}px`
    document.body.appendChild(container)
    const scene = new KitScene(container, kit, {})
    const allParts = kit.parts.map(part => part.id)
    scene.update({
        stage: 'done',
        progress: {
            ...createInitialKitProgress(),
            mode: 'free',
            stage: 'done',
            cutGates: kit.parts.flatMap(part => part.gates.map((_, index) => gateKey(part.id, index))),
            sanded: allParts,
            assembled: allParts,
            paints: kit.boxArt.paints,
            poses: kit.boxArt.poses,
            decals: kit.boxArt.decals.map((decal, index) => ({ ...decal, uid: `box${index}` })),
        },
        selectedPart: null,
        selectedDecal: null,
        showGhost: false,
    })
    const model = scene.renderModelCanvas(KIT_BOX_ART_MODEL_SIZE.width, KIT_BOX_ART_MODEL_SIZE.height, kit.boxArt.view)
    results[kit.slug] = drawKitBoxArt(document.createElement('canvas'), kit, model).toDataURL('image/png')
    scene.dispose()
    container.remove()
}
const output = document.createElement('pre')
output.id = 'box-art-output'
output.textContent = JSON.stringify(results)
document.body.appendChild(output)
