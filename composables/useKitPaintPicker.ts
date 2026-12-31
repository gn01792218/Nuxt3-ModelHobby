import type { InjectionKey, Ref } from 'vue'
import type { DigitalKit, KitFinish, KitPaint, KitPart, KitProgress } from '~/types/digitalKit'
import { canReuseKitPaint, getKitPaint, getKitZoneHex, kitPaintKey } from '~/utils/digitalKit'

interface KitPaintPickerSource {
    kit: DigitalKit
    progress: KitProgress
    selectedPart: string | null
    selectedZone: string | null
}

// 上一次選的質感：工作台提供一份，手機的畫面色盤與完整面板共用（新的範圍沿用它）
export const KIT_LAST_FINISH: InjectionKey<Ref<KitFinish>> = Symbol('kit-last-finish')

// 上色選色：選到的範圍目前的塗裝、質感沿用規則、各塗裝區的顯示色；上色面板與 3D 畫面底部的色盤共用
export function useKitPaintPicker(source: KitPaintPickerSource, onPaint: (partId: string, zoneId: string | null, paint: KitPaint) => void) {
    const assembledParts = computed(() => source.kit.parts.filter(part => source.progress.assembled.includes(part.id)))
    const selected = computed<KitPart | null>(() => source.kit.parts.find(part => part.id === source.selectedPart) ?? null)
    // 選到的範圍實際顯示的塗裝（一區沒自己塗時沿用整個零件的）與它自己塗的
    const current = computed(() => source.selectedPart ? getKitPaint(source.progress.paints, source.selectedPart, source.selectedZone) : null)
    const ownPaint = computed(() => source.selectedPart ? source.progress.paints[kitPaintKey(source.selectedPart, source.selectedZone)] ?? null : null)
    // 選到的範圍已上色時沿用它的質感，新的範圍沿用上一次選的質感
    const lastFinish = inject(KIT_LAST_FINISH, () => ref<KitFinish>('matte'), true)
    const finish = computed(() => current.value?.finish ?? lastFinish.value)

    const zoneHex = (zoneId: string) => selected.value ? getKitZoneHex(source.kit, source.progress.paints, selected.value, zoneId) : undefined
    // 有選零件、且上一個顏色跟目前不同時才顯示「套用上一個」
    const canReuse = (paint: KitPaint | null): paint is KitPaint => !!source.selectedPart && canReuseKitPaint(current.value, paint)

    function apply(color: string, value: KitFinish = finish.value) {
        if (!source.selectedPart) return
        lastFinish.value = value
        onPaint(source.selectedPart, source.selectedZone, { color, finish: value })
    }
    function setFinish(value: KitFinish) {
        lastFinish.value = value
        if (current.value) apply(current.value.color, value)
    }

    return { assembledParts, selected, current, ownPaint, finish, zoneHex, apply, setFinish, canReuse }
}
