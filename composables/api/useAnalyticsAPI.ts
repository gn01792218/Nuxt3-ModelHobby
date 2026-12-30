import type { DailyViewStat, SourceInput, ViewItemKind } from "~/utils/pageView";
import useApiBase from "./useApiBase";

export interface ViewSummary {
  today: { views: number, visitors: number }
  yesterday: { views: number, visitors: number }
  totalViews: number
  since: string | null
  daily: DailyViewStat[]
  previous: { views: number, visitors: number }
}
export interface RankCover {
  model: { name_zh: string, display_name: string | null, main_img: string | null, finish_infos: { gallery: string[] }[] }
  src: string | null
  finishFallback: boolean
}
export interface TopViewItem {
  id: number
  name: string
  views: number
  previousViews: number | null
  cover?: RankCover
  link?: string
}
export interface ItemViewCount {
  total: number
  recent: number
  carts?: number
  orders?: number
  paid?: number
}
export interface SourceStat {
  source: string
  label: string
  visits: number
  previousVisits: number | null
}
export interface ListingConversion {
  id: number
  name: string
  status: number
  modelId: number
  views: number
  carts: number
  orders: number
  paid: number
}

// 瀏覽統計：計次由前台瀏覽器端送出，其餘讀取限站長、只在後台瀏覽器端呼叫，都不需要 SSR
export default () => {
  const { fetchApiBase } = useApiBase()

  // 計次失敗不影響瀏覽與購物，不跳通知
  async function recordView(visitorId: string, path: string, source: SourceInput | null): Promise<void> {
    await fetchApiBase(`/api/analytics/view`, "post", { visitorId, path, source }, undefined, { silentError: true })
  }
  async function recordCartAdd(visitorId: string, listingId: number): Promise<void> {
    await fetchApiBase(`/api/analytics/cart`, "post", { visitorId, listingId }, undefined, { silentError: true })
  }
  async function getViewSummary(days: number): Promise<ViewSummary | null> {
    return await fetchApiBase(`/api/admin/analytics/summary?days=${days}`, "get")
  }
  async function getTopViewItems(range: number): Promise<{ pages: TopViewItem[], listings: TopViewItem[], models: TopViewItem[] } | null> {
    return await fetchApiBase(`/api/admin/analytics/top?range=${range}`, "get")
  }
  async function getSourceStats(range: number): Promise<{ sources: SourceStat[] } | null> {
    return await fetchApiBase(`/api/admin/analytics/sources?range=${range}`, "get")
  }
  async function getListingConversions(range: number): Promise<{ listings: ListingConversion[] } | null> {
    return await fetchApiBase(`/api/admin/analytics/conversion?range=${range}`, "get")
  }
  // 卡片背景補抓，失敗只顯示「–」
  async function getItemViewCounts(kind: ViewItemKind): Promise<{ counts: Record<number, ItemViewCount> } | null> {
    return await fetchApiBase(`/api/admin/analytics/item-views?kind=${kind}`, "get", undefined, undefined, { silentError: true })
  }

  return {
    recordView,
    recordCartAdd,
    getViewSummary,
    getTopViewItems,
    getListingConversions,
    getSourceStats,
    getItemViewCounts,
  }
}
