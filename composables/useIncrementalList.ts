import type { Ref, WatchSource } from 'vue'

interface IncrementalListOptions {
  stateKey: string //顯示數量存在 useState：從詳細頁回上一頁時保留已載入的數量，捲動位置才回得去
  pageSize?: number //每批張數，預設 24（卡片格線 2/3/4 欄都能整除）
  resetOn?: WatchSource[] //篩選、排序等條件改變時回到第一批；不要直接看清單本身，收藏數變動也會產生新陣列
}

// 長列表分批顯示：SSR 與第一次畫面只輸出第一批，捲到底（搭配 LoadMoreTrigger）再多顯示一批
export default <T>(items: Ref<T[]>, { stateKey, pageSize = 24, resetOn = [] }: IncrementalListOptions) => {
  const visibleCount = useState(stateKey, () => pageSize)

  const visibleItems = computed(() => items.value.slice(0, visibleCount.value))
  const hasMore = computed(() => visibleCount.value < items.value.length)

  function loadMore() {
    if (hasMore.value) visibleCount.value += pageSize
  }

  if (resetOn.length) watch(resetOn, () => { visibleCount.value = pageSize })

  return {
    visibleItems,
    hasMore,
    loadMore,
  }
}
