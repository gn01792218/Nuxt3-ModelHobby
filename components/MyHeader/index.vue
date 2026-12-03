<template>
    <section>
        <header ref="headerRef" :class="[isScrolling? 'bg-main-500/50 transition-all ease-in duration-1000 text-main-200': 'bg-main']" class="p-5 w-full flex flex-col flex-wrap items-center sm:flex-row sm:justify-between fixed z-[10]">
            <NavBar />
            <div class="flex mt-2 sm:mt-0">
                <!-- 商店頁的篩選區已有商品搜尋，不顯示藝廊搜尋，避免兩個搜尋框搶注意力 -->
                <SearchBar v-if="!isShopPage" :search-sorce="globalFinishedModel" :search-type="SearchModelType.Gallery" place-holder="藝廊搜尋" />
                <div v-if="user">
                    <p>歡迎 {{ user.user_metadata.full_name || user.user_metadata.display_name }}</p>
                    <UButton class="flex items-center" label="登出" icon="i-heroicons-user-16-solid" size="sm"
                        color="gray" variant="outline" :trailing="false" @click="logout" />
                </div>
                <!-- 帶上目前頁面，登入後跳回原頁 -->
                <UButton v-else class="flex items-center" icon="i-heroicons-user" size="sm" color="primary"
                    variant="solid" :trailing="false" :to="getLoginRoute(route.fullPath)" label="登入" />
            </div>
        </header>
        <!-- header 是 fixed，用同高度的佔位把內容往下推；量到實際高度前先用預估值 -->
        <div v-if="headerHeight" class="w-full" :style="{ height: `${headerHeight}px` }"></div>
        <div v-else class="w-full h-[140px] xs:h-[112px] sm:h-[72px]"></div>
        <div v-if="route.path === '/'" class="relative">
            <!-- 首頁出清跑馬燈：手機排在輪播圖上方，md 以上絕對定位疊在輪播圖上緣；左右間距對齊首頁內容。外層不要用 flex，Swiper 在 flex 容器內寬度會算錯 -->
            <HomeShopSection class="px-4 py-4 sm:px-10 md:absolute md:inset-x-0 md:top-0 md:z-[5] md:py-0" />
            <SwiperBase :slider-items="bannerItems" />
        </div>
    </section>
</template>

<script setup lang="ts">
import { useMyModelStore } from "~/store/useMyModelStore"
import { SearchModelType, type Model } from "~/types/model"
import { type ModelFinishInfo } from "~/types/finishInfo"

const route = useRoute()
const isShopPage = computed(() => route.path === '/shop' || route.path.startsWith('/shop/'))
//user相關
const { user } = useUser()
const { logout } = useAuth()

//pinan資料取用
const { allModelList, allfinishedModels } = storeToRefs(useMyModelStore())
//基本資料
const isScrolling = ref(false)
const headerRef = ref<HTMLElement | null>(null)
const headerHeight = ref(0)
let headerResizeObserver: ResizeObserver | null = null
const globalFinishedModel = computed(()=>{
    return allModelList.value.filter((m:Model)=>{
        return m.finish_infos.some((f:ModelFinishInfo)=>{
            return f.finished_date
        })
    })
})

onMounted(() => {
    window.addEventListener('scroll', handleScrolling)
    //header 高度會隨 NavBar 項目、登入狀態、螢幕寬度改變，佔位高度跟著實際高度走
    if (headerRef.value) {
        headerResizeObserver = new ResizeObserver(([entry]) => {
            headerHeight.value = (entry.target as HTMLElement).offsetHeight
        })
        headerResizeObserver.observe(headerRef.value)
    }
})
onBeforeUnmount(() => {
    window.removeEventListener('scroll', handleScrolling)
    headerResizeObserver?.disconnect()
    document.documentElement.style.removeProperty('--header-height')
})
//把 header 實際高度提供給全站通知定位（.toast-below-header），通知才不會蓋住 header 的登入/登出按鈕
watch(headerHeight, (height) => {
    document.documentElement.style.setProperty('--header-height', `${height}px`)
})

//背景顏色
function handleScrolling (){
    if(window.scrollY > 10) isScrolling.value = true
    else isScrolling.value = false
} 

//banner相關
const bannerItems = computed(()=>{
    return allfinishedModels.value.filter((model:Model)=>model.finish_infos.length && model.finish_infos[0].gallery.length)
    .sort((a:Model,b:Model)=>new Date(b.finish_infos[0].finished_date).getTime() - new Date(a.finish_infos[0].finished_date).getTime() )
    .slice(0,9)
})
</script>