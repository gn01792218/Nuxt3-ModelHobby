<template>
    <main class="pt-0 !mt-0">
        <!-- 頁面主標題只給搜尋引擎與螢幕閱讀器，版面已有頁首站名 -->
        <h1 class="sr-only">{{ siteSettings.siteName }}｜模型作品展示與收藏管理</h1>
        <!-- 節慶禮（例如新年禮）：活動期間才顯示 -->
        <FestivalGiftBanner class="mb-6" />
        <!-- 熱門排行區 -->
        <HomeHighlightBoard />
        <!-- 探索更多模型創作區：篩選 + 展示 -->
        <!-- id 給展示頁的模型資訊標籤用網址錨點（/?brand=...#explore）直接捲到篩選區 -->
        <section id="explore" class="scroll-mt-24 pt-8">
            <SectionTitle title="探索更多模型創作" icon="i-heroicons-sparkles" />

            <ShowcasePanel>
                <!-- 選項Filter區：軍事簡報面板風格，跟熱門排行的軍風配色呼應 -->
                <ModelFilterPanel
                    v-model:brand="selectedBrand"
                    v-model:type="selectedType"
                    v-model:scale="selectedScale"
                    v-model:theme="selectedTheme"
                    v-model:keyword="selectedKeyword"
                    :brand-options="brandOptions"
                    :type-options="typeOptions"
                    :scale-options="scaleOptions"
                    :theme-options="themeOptions"
                    @reset="reSetFilter"
                >
                    <template #actions>
                        <!-- 排序常駐在搜尋框旁，不收進篩選條件 -->
                        <MySelect
                            v-model="selectedSort"
                            :options="sortOptions"
                            aria-label="排序方式"
                            select-class="w-auto rounded-sm bg-olive-900/60 font-mono text-sm text-olive-50 ring-1 ring-olive-400/30 focus:ring-2 focus:ring-acent-400"
                        />
                    </template>
                </ModelFilterPanel>

                <!-- 展示區，從showcaseReadyModels列表中根據上面的Filter顯示項目 -->
                <!-- 分批顯示：先畫第一批，捲到底再多顯示一批，減少首頁 HTML、圖片與 hydrate 的量 -->
                <CardGrid>
                    <MyModelGalleryCard
                        v-for="model in visibleModels"
                        :key="model.id"
                        :model="model"
                    />
                </CardGrid>
                <LoadMoreTrigger :has-more="hasMoreModels" label="載入更多作品" @load="loadMoreModels" />
            </ShowcasePanel>
        </section>
    </main>
</template>
<script setup lang="ts">
import type { Model } from "@/types/model"
import { readQueryCode, toQueryCode } from "~/utils/queryState"
import { buildWebSiteJsonLd } from "~/utils/seo"
import { useMyModelStore } from "~/store/useMyModelStore"

const { siteSettings } = useSiteSettings()
const { showcaseReadyModels } = useMyModel()
const { favoriteCount } = useFavorite()

const {
  brandOptions,
  scaleOptions,
  typeOptions,
  themeOptions,
  selectedBrand,
  selectedScale,
  selectedType,
  selectedTheme,
  selectedKeyword,
  filteredModels: filteredByOptions,
  reSetFilter: reSetOptionFilter,
} = useModelFilter(showcaseReadyModels, { excludeTypeOptions: SHOWCASE_EXCLUDED_TYPES, query: {} })

const sortOptions = ['最新完成在前', '收藏數：多→少', '最早新增在前']
const selectedSort = ref(sortOptions[0])
//排序名稱含「：→」等符號，網址改用英文代碼
const SORT_QUERY_CODES: Record<string, string> = {
  finished: '最新完成在前',
  favorites: '收藏數：多→少',
  oldest: '最早新增在前',
}
useQuerySync({
  sort: { state: selectedSort, defaultValue: sortOptions[0], fromQuery: raw => readQueryCode(raw, SORT_QUERY_CODES), toQuery: value => toQueryCode(value, SORT_QUERY_CODES) },
})

const filteredModels = computed<Model[]>(() => {
  const result = filteredByOptions.value

  if (selectedSort.value === '收藏數：多→少') {
    return [...result].sort((a, b) => favoriteCount(b) - favoriteCount(a))
  }
  if (selectedSort.value === '最新完成在前') {
    return [...result].sort((a, b) => new Date(b.finish_infos[0]?.finished_date ?? 0).getTime() - new Date(a.finish_infos[0]?.finished_date ?? 0).getTime())
  }
  if (selectedSort.value === '最早新增在前') {
    return [...result].sort((a, b) => a.id - b.id)
  }
  return result
})
const { visibleItems: visibleModels, hasMore: hasMoreModels, loadMore: loadMoreModels } = useIncrementalList(filteredModels, {
  stateKey: 'home-explore-visible-count',
  resetOn: [selectedBrand, selectedType, selectedScale, selectedTheme, selectedKeyword, selectedSort],
})

// 分享預覽圖用最新完成的作品
const { latestFinishedModels } = storeToRefs(useMyModelStore())
const { getModelFinishImagePublicUrl } = useMyModelImg()
usePageSeo(() => {
  const coverImg = latestFinishedModels.value[0]?.finish_infos[0]?.gallery[0]
  return { image: coverImg ? getModelFinishImagePublicUrl(coverImg) : undefined }
})

// 網站名稱結構化資料：只放首頁（Google 只讀首頁的 WebSite 資料）
const { siteUrl } = useRuntimeConfig().public
useHead({
  script: [{ type: 'application/ld+json', innerHTML: computed(() => buildWebSiteJsonLd(siteUrl, siteSettings.value)) }],
})

function reSetFilter() {
    reSetOptionFilter()
    selectedSort.value = sortOptions[0]
}
</script>