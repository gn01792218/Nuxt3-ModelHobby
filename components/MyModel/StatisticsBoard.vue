<template>
    <!-- 頁面固定深藍底：文字指定淺色，不跟著裝置的淺色模式變黑 -->
    <div class="text-steel-100">
        <p>總花費 : <span class="text-acent-300">{{ totalCoast }}</span>台幣（含追加金額，四捨五入）</p>
        <p>目前共有{{ myModelCount }} 個模型-賣出{{ selledCount }} = {{ myModelCount - selledCount }}</p>
        <p>未入庫:{{ unStockInCount }}個</p>
        <p>未組裝:{{ unFinishedCount }}個</p>
        <p>已組裝:{{ finishedCount }}個</p>
        <p class="cursor-pointer" @click="openModelsDetailModal(selledModels, true)">已賣出: {{ selledCount }}個(共賣出{{ selledAmount }}元<template v-if="totalSellingFees">，手續費 {{ totalSellingFees }} 元</template>，毛利<span :class="profitClass(totalProfit)">{{ profitText(totalProfit) }}</span>元)</p>
        <SearchBar class="mt-3" :search-sorce="myModelList" :search-type="SearchModelType.MyModel" place-holder="個人模型搜尋"/>
    </div>
    <UDivider>
        <p class="text-white">{{ purchaseDate }} 統計資訊</p>
        <MySelect class="cursor-pointer" v-model="purchaseDate" :options="purchaseDateSelects" option-attribute="name" variant="none" select-class="!text-white [&>option]:bg-steel-900 [&>option]:text-white" @change="onPurchaseDateChange"/>
    </UDivider>
    <div class="text-steel-100">
        <p>本月花費（含追加金額） <span class="text-acent-300">{{ thisMonthPurchaseCoast }}</span>元</p>
        <p class="cursor-pointer" @click="openModelsDetailModal(thisMonthFinishedModels)">已完成<span
                class="text-olive-300">{{ thisMonthFinishedCount }}</span>個模型</p>
        <p class="cursor-pointer" @click="openModelsDetailModal(thisMonthPurchaseModels)">本月購入了<span
                class="text-olive-300">{{ thisMonthPurchaseModelsCount }}個模型</span></p>
        <p>模型完成數量順逆差 :
            <span
                :class="[thisMonthFinishedCount - thisMonthPurchaseModelsCount >= 0 ? 'text-olive-300' : 'text-acent-300']">
                {{ thisMonthFinishedCount - thisMonthPurchaseModelsCount }}
            </span>
        </p>
    </div>
</template>

<script setup lang="ts">
import { SearchModelType, type Model } from '~/types/model'
import { useMyModelStore } from '~/store/useMyModelStore'
import type { PurchaseInfo } from '~/types/purchaseInfo';
const {
    targetDate,
    myModelList,
    selledModels,
    myModelCount,
    unStockInCount,
    unFinishedCount,
    finishedCount,
    selledCount,
    thisMonthFinishedModels,
    thisMonthFinishedCount,
    thisMonthPurchaseModels,
    thisMonthPurchaseModelsCount,
    thisMonthPurchaseCoast
} = storeToRefs(useMyModelStore())

const { setOpenSearchPanel, setSearchResult, setTargetDate, setSearchModelType } = useMyModelStore()
const { sortDateArray, formateDateYYYYMM } = useDate()
const { profitText, profitClass } = useProfit()
const { getTotalCost, getSoldAmount, getTotalSellingFees, getTotalSoldProfit } = useModelStatistics()

const purchaseInfos = computed<PurchaseInfo[]>(()=>{
    const purchaseInfos:PurchaseInfo[] = []
    myModelList.value.forEach((model:Model)=>{
        model.purchase_infos?.forEach(info=>purchaseInfos.push(info))
    })
    return purchaseInfos
})
const purchaseDate = ref<string | Date>(targetDate.value)
const purchaseDateSelects = computed<string[] | Date[]>(()=>{
    const set = new Set<string>(purchaseInfos.value?.filter((info:PurchaseInfo)=>info.purchase_date).map((info:PurchaseInfo)=>{
        return `${formateDateYYYYMM(info.purchase_date!,'-')}`
    }))
    set.add(formateDateYYYYMM(new Date(),'-')) // 推入當月日期( 以免沒有當月購買資訊時，將無法選擇當月資訊 )
    return sortDateArray(Array.from(set))
})

const totalCoast = computed(()=>getTotalCost(myModelList.value))
const selledAmount = computed(()=>getSoldAmount(selledModels.value))
const totalProfit = computed(()=>getTotalSoldProfit(selledModels.value))
//平台抽成合計（毛利已扣掉），沒有手續費時不顯示
const totalSellingFees = computed(()=>getTotalSellingFees(selledModels.value))
function openModelsDetailModal(models:Model[], showProfit = false){
    setOpenSearchPanel(true)
    setSearchModelType(SearchModelType.MyModel)
    setSearchResult(models, showProfit)
}
function onPurchaseDateChange(){
    setTargetDate(purchaseDate.value)
}

</script>