import { isInteractiveClick } from '~/utils/isInteractiveClick'

// 分頁列表的多選：勾選的 id 跨分頁累積，「全選此分頁」只選目前分頁看得到的項目（例如篩選後的子分頁）
export default function useTabSelection<T>(currentItems: Ref<T[]>, getId: (item: T) => number) {
    const selectedIds = ref<number[]>([])

    const currentIds = computed(() => currentItems.value.map(getId))
    const isAllSelected = computed(() =>
        currentIds.value.length > 0 && currentIds.value.every(id => selectedIds.value.includes(id))
    )
    const isPartlySelected = computed(() =>
        !isAllSelected.value && currentIds.value.some(id => selectedIds.value.includes(id))
    )

    function toggleCurrent(checked: boolean) {
        const others = selectedIds.value.filter(id => !currentIds.value.includes(id))
        selectedIds.value = checked ? [...others, ...currentIds.value] : others
    }
    function toggle(id: number) {
        selectedIds.value = selectedIds.value.includes(id)
            ? selectedIds.value.filter(selected => selected !== id)
            : [...selectedIds.value, id]
    }
    function unselect(ids: number[]) {
        const removed = new Set(ids)
        selectedIds.value = selectedIds.value.filter(id => !removed.has(id))
    }

    // 點整張卡片切換勾選：卡片內的按鈕、連結、勾選框照原本功能，不切換
    function toggleByClick(event: MouseEvent, id: number) {
        if (!isInteractiveClick(event)) toggle(id)
    }

    return { selectedIds, isAllSelected, isPartlySelected, toggle, toggleByClick, toggleCurrent, unselect }
}
