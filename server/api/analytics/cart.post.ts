import { handleAnalyticsWrite } from '@/server/utils/analyticsRequest'
import { recordCartAdd } from '@/server/utils/pageView'
import { parseCartAddBody } from '~/utils/pageView'

// 加入購物車計次（公開、不用登入，商品轉換用）：購物車存在訪客瀏覽器，加入時由前端送出（composables/useViewTracking.ts），規則見 docs/analytics.md
export default defineEventHandler(event =>
    handleAnalyticsWrite(event, parseCartAddBody, input => recordCartAdd(input.visitorId, input.listingId)))
