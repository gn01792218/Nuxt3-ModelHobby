// 全站阻擋「滑鼠滾輪改變數字欄位的值」：focus 中的 number input 收到滾輪時先 blur，
// 瀏覽器就不會加減數值，頁面照常捲動（不呼叫 preventDefault，listener 可維持 passive）
export default defineNuxtPlugin(() => {
  document.addEventListener(
    'wheel',
    (event) => {
      const active = document.activeElement
      if (
        active instanceof HTMLInputElement &&
        active.type === 'number' &&
        event.target instanceof Node &&
        active.contains(event.target)
      ) {
        active.blur()
      }
    },
    { passive: true, capture: true }
  )
})
