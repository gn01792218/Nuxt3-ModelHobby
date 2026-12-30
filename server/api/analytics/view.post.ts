import { handleAnalyticsWrite } from '@/server/utils/analyticsRequest'
import { recordPageView } from '@/server/utils/pageView'
import { parseViewBody } from '~/utils/pageView'

// 瀏覽計次（公開、不用登入）：前台頁面載入後由瀏覽器送出（plugins/page-view.client.ts），規則見 docs/analytics.md
// 只收匿名訪客代碼、頁面路徑（對應的商品/作品與頁面類型由 server 判斷）與外部進站時的來源網域或連結標記，不存 IP 與 User-Agent
export default defineEventHandler(event =>
    handleAnalyticsWrite(event, parseViewBody, input => recordPageView(input.visitorId, input.item, input.page, input.source)))
