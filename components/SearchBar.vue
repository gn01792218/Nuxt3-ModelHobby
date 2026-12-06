<template>
    <!-- inline-flex：預設依內容寬度；外層給寬度（例如頁首的 flex-1）時輸入框跟著撐滿 -->
    <div class="inline-flex items-center gap-1">
        <MyInput type="text" class="min-w-0 flex-1" v-model="keyword" :placeholder="placeHolder" @keypress.enter="search" />
        <UButton color="pink" icon="i-heroicons-magnifying-glass" size="sm" variant="solid" :trailing="false"
            @click="search" />
    </div>
</template>

<script setup lang="ts">
import { useMyModelStore } from "~/store/useMyModelStore"
import { SearchModelType, type Model } from "~/types/model"
const props = defineProps<{
    searchSorce: Model[],
    placeHolder:string,
    searchType:SearchModelType
}>()

//搜尋相關
const { setOpenSearchPanel, setSearchResult, setSearchModelType } = useMyModelStore()
const { matchesKeyword } = useModelKeywordFilter()
const keyword = ref('')
function search() {
    setOpenSearchPanel(true)
    setSearchModelType(props.searchType)
    setSearchResult(
        props.searchSorce.filter((model:Model) => keyword.value.trim() && matchesKeyword(model, keyword.value))
    )
}
</script>