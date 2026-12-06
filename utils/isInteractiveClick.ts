const INTERACTIVE_SELECTOR = 'a, button, input, label, select, textarea, [role="button"], [contenteditable="true"]'

// 點整張卡片觸發動作（例如勾選）時，判斷這次點擊是否落在卡片內自己有功能的元素上（按鈕、連結、勾選框），是的話卡片不要再處理
// 拖曳選取文字結束的那次點擊也算，避免使用者只是想複製文字卻被切換勾選
export function isInteractiveClick(event: MouseEvent): boolean {
    const target = event.target
    if (target instanceof Element && target.closest(INTERACTIVE_SELECTOR)) return true
    return !!window.getSelection()?.toString()
}
