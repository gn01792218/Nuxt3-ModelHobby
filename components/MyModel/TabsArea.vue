<template>
    <UTabs :items="tabItems" @change="onTabChange" v-model="currentModeStatusTab" :ui="tabsUi">
        <template #default="{ item }">
            <span class="flex flex-col items-center leading-tight">
                <span>{{ item.label }}</span>
                <span class="text-xs opacity-75">({{ item.count }})</span>
            </span>
        </template>
        <template #未組裝="{ item }">
            <div class="flex justify-end mb-2">
                <MyInput v-model="filterKeyword" icon="i-heroicons-magnifying-glass" placeholder="搜尋此分類" class="w-full sm:w-64" />
            </div>
            <MyModelCardGroup :group-title="item.label" :card-list="filteredUnFinishedModels" :status="ModelStatus.未組裝" />
        </template>
        <template #已組裝="{ item }">
            <div class="flex justify-end mb-2">
                <MyInput v-model="filterKeyword" icon="i-heroicons-magnifying-glass" placeholder="搜尋此分類" class="w-full sm:w-64" />
            </div>
            <MyModelCardGroup :group-title="item.label" :card-list="filteredFinishedModels" :status="ModelStatus.已組裝" />
        </template>
        <template #未入庫="{ item }">
            <div class="flex justify-end mb-2">
                <MyInput v-model="filterKeyword" icon="i-heroicons-magnifying-glass" placeholder="搜尋此分類" class="w-full sm:w-64" />
            </div>
            <MyModelCardGroup :group-title="item.label" :card-list="filteredUnStockInModels" :status="ModelStatus.未入庫" />
        </template>
        <template #已賣出="{ item }">
            <div class="flex justify-end mb-2">
                <MyInput v-model="filterKeyword" icon="i-heroicons-magnifying-glass" placeholder="搜尋此分類" class="w-full sm:w-64" />
            </div>
            <MyModelCardGroup :group-title="item.label" :card-list="filteredSelledModels" :status="ModelStatus.已賣出" />
        </template>
    </UTabs>
</template>

<script setup lang="ts">
import { useMyModelStore } from "~/store/useMyModelStore"
import { type Model, ModelStatus } from "~/types/model"

const props = defineProps<{
    unFinishedModels: Model[],
    finishedModels: Model[],
    unStockInModels: Model[],
    selledModels: Model[]
}>()

const { setCurrentModelStatusTab } = useMyModelStore()
const { currentModeStatusTab, unFinishedCount, finishedCount, unStockInCount, selledCount } = storeToRefs(useMyModelStore())
const { filterModelsByKeyword } = useModelKeywordFilter()

const filterKeyword = ref('')
const filteredUnFinishedModels = computed(() => filterModelsByKeyword(props.unFinishedModels, filterKeyword.value))
const filteredFinishedModels = computed(() => filterModelsByKeyword(props.finishedModels, filterKeyword.value))
const filteredUnStockInModels = computed(() => filterModelsByKeyword(props.unStockInModels, filterKeyword.value))
const filteredSelledModels = computed(() => filterModelsByKeyword(props.selledModels, filterKeyword.value))
const tabItems = computed(() => [//這裡的順序影響tab的排列順序
    {
        slot: '未組裝',
        label: '未組裝',
        count: unFinishedCount.value
    },
    {
        slot: '已組裝',
        label: '已組裝',
        count: finishedCount.value
    },
    {
        slot: '未入庫',
        label: '未入庫',
        count: unStockInCount.value
    },
    {
        slot: '已賣出',
        label: '已賣出',
        count: selledCount.value
    },
])
function onTabChange(index: number) {
    setCurrentModelStatusTab(index)
}
const tabsUi = {
    list: {
        height: 'h-14',
        tab: {
            height: 'h-14'
        }
    }
}
</script>