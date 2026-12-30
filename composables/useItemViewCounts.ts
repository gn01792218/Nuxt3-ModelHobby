import useAnalyticsAPI, { type ItemViewCount } from '~/composables/api/useAnalyticsAPI'
import type { ViewItemKind } from '~/utils/pageView'

// 後台卡片顯示的單項瀏覽次數（商品或作品），限站長頁面使用
// 同一類只抓一次、所有卡片共用；進到後台頁面時呼叫 load 重新整理（離開再回來會看到最新數字）
const pending = new Map<ViewItemKind, Promise<void>>()

export default function useItemViewCounts(kind: ViewItemKind) {
  const { getItemViewCounts } = useAnalyticsAPI()
  //null：還沒抓到或抓取失敗，卡片顯示「–」
  const counts = useState<Record<number, ItemViewCount> | null>(`item-view-counts-${kind}`, () => null)

  function load() {
    if (!import.meta.client) return Promise.resolve()
    const inflight = pending.get(kind)
    if (inflight) return inflight
    const request = getItemViewCounts(kind).then((data) => {
      if (data) counts.value = data.counts
    }).finally(() => pending.delete(kind))
    pending.set(kind, request)
    return request
  }

  // 沒有任何紀錄的項目算 0（商品連同購物車、下單、成交）
  function getCount(id: number): ItemViewCount | null {
    if (!counts.value) return null
    return counts.value[id] ?? (kind === 'listing' ? { total: 0, recent: 0, carts: 0, orders: 0, paid: 0 } : { total: 0, recent: 0 })
  }

  return { counts, load, getCount }
}
