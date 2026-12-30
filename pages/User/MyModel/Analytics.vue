<template>
    <main class="space-y-6">
        <section>
            <SectionTitle title="瀏覽統計" icon="i-heroicons-chart-bar" />
            <ul class="list-disc space-y-1 pl-5 text-sm text-steel-300">
                <li>只統計前台公開頁面，不含站長登入時的瀏覽、搜尋引擎等機器人，以及後台、會員、購物車與登入頁面。</li>
                <li>訪客以瀏覽器辨識：同一個瀏覽器一天內只算 1 位，換裝置、換瀏覽器或清除瀏覽資料會算成新訪客。</li>
                <li>商品與作品的瀏覽次數、加入購物車同一位訪客每天只算 1 次；日期一律以台灣時間計算。</li>
                <li>增減百分比是跟前一段同樣天數的期間比較（例如近 30 天跟再往前 30 天比）。</li>
            </ul>
        </section>

        <!-- 最重要的三個數字放最上面 -->
        <section aria-label="摘要" class="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <PanelCard v-for="tile in summaryTiles" :key="tile.label">
                <p class="text-sm text-steel-300">{{ tile.label }}</p>
                <p class="mt-1 text-3xl font-bold text-white">{{ tile.value }}</p>
                <p v-if="tile.hint" class="mt-1 text-xs text-steel-300">{{ tile.hint }}</p>
            </PanelCard>
        </section>

        <PanelCard>
            <div class="mb-4 flex flex-wrap items-center gap-3">
                <h3 class="text-lg font-bold">每日趨勢</h3>
                <p v-if="summary" class="text-sm text-steel-300">
                    近 {{ trendDays }} 天共 {{ rangeViews.toLocaleString('en-US') }} 次瀏覽
                    <AnalyticsChangeBadge :current="rangeViews" :previous="summary.previous.views" />，
                    平均每天 {{ averageVisitors }} 位訪客
                    <AnalyticsChangeBadge :current="rangeVisitors" :previous="summary.previous.visitors" />
                </p>
                <AnalyticsRangeButtons v-model="trendDays" class="ml-auto" :options="TREND_DAY_OPTIONS" label="趨勢圖期間" />
            </div>
            <p v-if="!summary" class="py-16 text-center text-steel-300" role="status">{{ summaryFailed ? '讀取失敗，請重新整理頁面再試一次' : '讀取中…' }}</p>
            <template v-else>
                <AnalyticsTrendChart :data="summary.daily" />
                <button
                    type="button"
                    class="mt-3 rounded text-sm text-acent-300 underline underline-offset-2 hover:text-acent-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300"
                    :aria-expanded="showTable"
                    @click="showTable = !showTable"
                >
                    {{ showTable ? '收起每日數字' : '顯示每日數字' }}
                </button>
                <CollapseSection :open="showTable">
                    <div class="mt-2 max-h-80 overflow-y-auto">
                        <table class="w-full text-sm">
                            <thead class="sticky top-0 bg-steel-900 text-left text-steel-300">
                                <tr>
                                    <th class="py-1 font-normal">日期</th>
                                    <th class="py-1 text-right font-normal">瀏覽次數</th>
                                    <th class="py-1 text-right font-normal">訪客</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="row in tableRows" :key="row.day" class="border-t border-steel-700">
                                    <td class="py-1">{{ row.day.replaceAll('-', '/') }}</td>
                                    <td class="py-1 text-right tabular-nums">{{ row.views.toLocaleString('en-US') }}</td>
                                    <td class="py-1 text-right tabular-nums">{{ row.visitors.toLocaleString('en-US') }}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </CollapseSection>
            </template>
        </PanelCard>

        <PanelCard>
            <div class="mb-4 flex flex-wrap items-center gap-3">
                <h3 class="text-lg font-bold">熱門排行</h3>
                <AnalyticsRangeButtons v-model="rankRange" class="ml-auto" :options="RANK_RANGE_OPTIONS" label="排行期間" />
            </div>
            <p v-if="!top" class="py-8 text-center text-steel-300" role="status">{{ topFailed ? '讀取失敗，請重新整理頁面再試一次' : '讀取中…' }}</p>
            <div v-else class="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
                <AnalyticsRankList title="頁面" :items="top.pages" empty-text="這段期間還沒有頁面瀏覽紀錄" />
                <AnalyticsRankList title="商品" :items="top.listings" empty-text="這段期間還沒有商品被瀏覽" />
                <AnalyticsRankList title="作品" :items="top.models" :link-for="getModelAdminPath" empty-text="這段期間還沒有作品被瀏覽" />
            </div>
        </PanelCard>

        <PanelCard>
            <div class="mb-2 flex flex-wrap items-center gap-3">
                <h3 class="text-lg font-bold">訪客來源</h3>
                <AnalyticsRangeButtons v-model="sourceRange" class="ml-auto" :options="RANK_RANGE_OPTIONS" label="訪客來源期間" />
            </div>
            <p class="mb-4 text-sm text-steel-300">每次從外部進到網站算一次到訪（站內換頁不算）；連結上有來源標記時以標記為準。</p>
            <div class="grid grid-cols-1 gap-6 md:grid-cols-2">
                <p v-if="!sourceItems" class="py-8 text-center text-steel-300" role="status">{{ sourceFailed ? '讀取失敗，請重新整理頁面再試一次' : '讀取中…' }}</p>
                <AnalyticsRankList v-else title="來源" :items="sourceItems" empty-text="這段期間還沒有到訪紀錄" />
                <section class="min-w-0">
                    <h4 class="mb-2 font-bold text-steel-100">分享連結加上來源標記</h4>
                    <AnalyticsShareLinkTool />
                </section>
            </div>
        </PanelCard>

        <PanelCard>
            <div class="mb-2 flex flex-wrap items-center gap-3">
                <h3 class="text-lg font-bold">商品轉換</h3>
                <AnalyticsRangeButtons v-model="conversionRange" class="ml-auto" :options="RANK_RANGE_OPTIONS" label="商品轉換期間" />
            </div>
            <p class="mb-4 text-sm text-steel-300">瀏覽與加入購物車以人次計（同一訪客每天只算 1 次）；下單是期間內建立、含這件商品的訂單（含之後取消的），成交是其中已確認入帳的；訂單只算開始統計之後的，跟瀏覽同一個基準；成交率 = 成交 ÷ 瀏覽。</p>
            <p v-if="!conversion" class="py-8 text-center text-steel-300" role="status">{{ conversionFailed ? '讀取失敗，請重新整理頁面再試一次' : '讀取中…' }}</p>
            <AnalyticsConversionTable v-else :rows="conversion" />
        </PanelCard>
    </main>
</template>

<script setup lang="ts">
import useAnalyticsAPI, { type ListingConversion, type SourceStat, type TopViewItem, type ViewSummary } from '~/composables/api/useAnalyticsAPI'
import { getModelAdminPath } from '~/utils/modelRoute'
import { RANK_RANGE_OPTIONS, TREND_DAY_OPTIONS } from '~/utils/pageView'
import { readQueryText, type RawQueryValue } from '~/utils/queryState'

const { getViewSummary, getTopViewItems, getListingConversions, getSourceStats } = useAnalyticsAPI()

const trendDays = ref<number>(30)
const rankRange = ref<number>(30)
const conversionRange = ref<number>(30)
const sourceRange = ref<number>(30)
const showTable = ref(false)
// 期間同步到網址，重新整理或回上一頁保留；只接受既有選項
function numberOptionField(state: Ref<number>, options: readonly number[], defaultValue: number) {
    return {
        state,
        defaultValue,
        fromQuery: (raw: RawQueryValue) => {
            const value = readQueryText(raw)
            return options.find(option => String(option) === value)
        },
        toQuery: (value: number) => String(value),
    }
}
useQuerySync({
    days: numberOptionField(trendDays, TREND_DAY_OPTIONS, 30),
    rank: numberOptionField(rankRange, RANK_RANGE_OPTIONS, 30),
    conversion: numberOptionField(conversionRange, RANK_RANGE_OPTIONS, 30),
    source: numberOptionField(sourceRange, RANK_RANGE_OPTIONS, 30),
})

// 各區塊的資料：換期間時保留舊資料直到新資料回來，避免畫面閃成「讀取中」；只採用最後一次請求的結果，從沒成功過才顯示讀取失敗
function useRangeData<T>(range: Ref<number>, fetcher: (range: number) => Promise<T | null>) {
    const data = ref<T | null>(null) as Ref<T | null>
    const failed = ref(false)
    let latest = 0
    async function load() {
        const request = ++latest
        failed.value = false
        const result = await fetcher(range.value)
        if (request !== latest) return
        if (result) data.value = result
        else failed.value = !data.value
    }
    onMounted(load)
    watch(range, load)
    return { data, failed }
}
const { data: summary, failed: summaryFailed } = useRangeData<ViewSummary>(trendDays, getViewSummary)
const { data: top, failed: topFailed } = useRangeData<{ pages: TopViewItem[], listings: TopViewItem[], models: TopViewItem[] }>(rankRange, getTopViewItems)
const { data: conversionData, failed: conversionFailed } = useRangeData<{ listings: ListingConversion[] }>(conversionRange, getListingConversions)
const conversion = computed(() => conversionData.value?.listings ?? null)
const { data: sourceData, failed: sourceFailed } = useRangeData<{ sources: SourceStat[] }>(sourceRange, getSourceStats)
// 來源清單沿用排行清單元件的格式（名稱、次數、比前期增減）
const sourceItems = computed<TopViewItem[] | null>(() => sourceData.value?.sources.map((stat, index) => ({
    id: index + 1,
    name: stat.label,
    views: stat.visits,
    previousViews: stat.previousVisits,
})) ?? null)

function formatNumber(value: number | undefined) {
    return value === undefined ? '–' : value.toLocaleString('en-US')
}
const summaryTiles = computed(() => [
    // 今天還沒過完，不跟昨天算百分比，只列昨天全天的數字當參考
    { label: '今日訪客', value: formatNumber(summary.value?.today.visitors), hint: summary.value ? `昨天全天 ${formatNumber(summary.value.yesterday.visitors)} 位` : '' },
    { label: '今日瀏覽次數', value: formatNumber(summary.value?.today.views), hint: summary.value ? `昨天全天 ${formatNumber(summary.value.yesterday.views)} 次` : '' },
    {
        label: '累計瀏覽次數',
        value: formatNumber(summary.value?.totalViews),
        hint: summary.value?.since ? `自 ${summary.value.since.replaceAll('-', '/')} 開始統計` : summary.value ? '還沒有任何瀏覽紀錄' : '',
    },
])
const rangeViews = computed(() => summary.value?.daily.reduce((sum, row) => sum + row.views, 0) ?? 0)
const rangeVisitors = computed(() => summary.value?.daily.reduce((sum, row) => sum + row.visitors, 0) ?? 0)
const averageVisitors = computed(() => {
    const days = summary.value?.daily.length ?? 0
    return days ? Math.round(rangeVisitors.value / days * 10) / 10 : 0
})
// 表格新的日期在上面
const tableRows = computed(() => [...(summary.value?.daily ?? [])].reverse())
</script>
