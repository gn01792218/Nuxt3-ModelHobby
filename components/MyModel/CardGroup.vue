<template>
    <section class="p-0">
        <p>{{ groupTitle }} {{ cardList.length }} 款<template v-if="status !== undefined"> / {{ sumStatusAmount(cardList, status) }} 件</template></p>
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
const { visibleItems: visibleCards, hasMore, loadMore } = useIncrementalList(toRef(props, 'cardList'), {
    stateKey: `my-model-cards-visible-${props.status ?? 'all'}`,
    resetOn: [() => props.filterKey],
})
</script>
