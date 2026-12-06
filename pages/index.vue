<template>
    <main class="pt-0 !mt-0">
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
                <CardGrid>
                    <MyModelGalleryCard
                        v-for="model in filteredModels"
                        :key="model.id"
                        :model="model"
                    />
                </CardGrid>
            </ShowcasePanel>
        </section>
    </main>
</template>
<script setup lang="ts">
import type { Model } from "@/types/model"
import { readQueryCode, toQueryCode } from "~/utils/queryState"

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
function reSetFilter() {
    reSetOptionFilter()
    selectedSort.value = sortOptions[0]
}
</script>