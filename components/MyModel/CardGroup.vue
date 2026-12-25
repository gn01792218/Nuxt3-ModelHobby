<template>
    <section class="p-0">
        <p class="mb-2 text-steel-100">{{ groupTitle }} {{ cardList.length }} 款<template v-if="status !== undefined"> / {{ sumStatusAmount(cardList, status) }} 件</template></p>
        <ul class="grid gap-2 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
            <li class="border-2 mb-5" v-for="model in visibleCards" :key="model.id">
                <MyModelCard :model-data="model" :status="status" />
            </li>
        </ul>
        <LoadMoreTrigger :has-more="hasMore" @load="loadMore" />
    </section>
</template>
<script lang="ts" setup>
import { type Model, ModelStatus } from "../../types/model"
import { sumStatusAmount } from "../../utils/modelStatus"
const props = defineProps<{
    groupTitle:string,
    cardList: Model[],
    status?: ModelStatus,
    filterKey?: string, //篩選條件（例如搜尋關鍵字），改變時回到第一批
}>()

//一個分頁可能有幾百張卡片，分批畫出；依狀態分開記數量，從詳細頁回來時保留已載入的張數
const stateKey = `my-model-cards-visible-${props.status ?? 'all'}`
const filterKey = computed(() => props.filterKey ?? '')
//篩選條件是各分頁共用的：沒顯示的分頁在條件改過後再顯示時，也要從第一批開始
const lastFilterKey = useState(`${stateKey}-filter-key`, () => filterKey.value)
if (lastFilterKey.value !== filterKey.value) clearNuxtState(stateKey)
lastFilterKey.value = filterKey.value
watch(filterKey, (key) => { lastFilterKey.value = key })

const { visibleItems: visibleCards, hasMore, loadMore } = useIncrementalList(toRef(props, 'cardList'), {
    stateKey,
    resetOn: [filterKey],
})
</script>
