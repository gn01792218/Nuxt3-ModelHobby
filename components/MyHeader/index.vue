<template>
    <section>
        <!-- 捲動後改成半透明深藍＋毛玻璃，最差情況（底下是白色內容）文字仍維持 4.5:1 以上對比 -->
        <header ref="headerRef"
            :class="isScrolling ? 'bg-main-950/85 shadow-lg shadow-main-950/30 backdrop-blur-md' : 'bg-main'"
            class="fixed z-[10] w-full text-main-50 transition-[background-color,box-shadow] duration-300 motion-reduce:transition-none">
            <!-- 全站公告：只在前台頁面顯示，放在頁首最上方跟著固定，往下捲也看得到；站長公告與回饋公告輪播（訪客可各自關閉） -->
            <SiteAnnouncement v-if="showAnnouncementBar" :items="shownAnnouncements" />
            <!-- 手機兩列：第一列站名＋會員，第二列導覽＋搜尋；md 以上排成一列。站長第一列多一顆後台按鈕，320px 寬仍要放得下（手機版按鈕只留圖示、不顯示箭頭） -->
            <div class="flex flex-wrap items-center gap-x-2 gap-y-3 px-4 py-3 sm:gap-x-3 sm:px-10 md:flex-nowrap md:gap-x-6">
                <NuxtLink to="/" :aria-label="`${siteSettings.siteName} 首頁`"
                    class="order-1 flex shrink-0 items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300">
                    <SiteBrand :title="siteSettings.headerTitle" :accent="siteSettings.headerTitleAccent" :subtitle="siteSettings.headerSubtitle" :logo-src="siteImages.logo" />
                </NuxtLink>
                <div class="order-2 ml-auto flex items-center gap-1 md:order-5 md:ml-0">
                    <MyHeaderAdminMenu v-if="user" />
                    <MyHeaderCartButton />
                    <MyHeaderUserMenu v-if="user" />
                    <!-- 帶上目前頁面，登入後跳回原頁 -->
                    <NuxtLink v-else :to="getLoginRoute(route.fullPath)"
                        class="inline-flex items-center gap-1.5 rounded-full bg-acent-600 px-4 py-1.5 text-sm font-medium text-main-50 transition-colors duration-200 hover:bg-acent-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300 motion-reduce:transition-none">
                        <UIcon name="i-heroicons-user" class="h-4 w-4" aria-hidden="true" />
                        <span>登入</span>
                    </NuxtLink>
                </div>
                <div class="order-3 h-0 basis-full md:hidden" aria-hidden="true" />
                <NavBar class="order-4 md:order-2 md:mr-auto" />
                <!-- 商店頁的篩選區已有商品搜尋，不顯示藝廊搜尋，避免兩個搜尋框搶注意力 -->
                <SearchBar v-if="!isShopPage" class="order-5 min-w-0 flex-1 md:order-3 md:w-64 md:flex-none"
                    :search-sorce="globalFinishedModel" :search-type="SearchModelType.Gallery" place-holder="藝廊搜尋" :prepare="ensureModelList" />
            </div>
        </header>
        <!-- header 是 fixed，用同高度的佔位把內容往下推；量到實際高度前先用預估值 -->
        <div v-if="headerHeight" class="w-full" :style="{ height: `${headerHeight}px` }"></div>
        <div v-else class="w-full" :class="announcementShown ? 'h-[156px] md:h-[104px]' : 'h-[108px] md:h-[60px]'"></div>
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
const { siteSettings, siteImages } = useSiteSettings()
//公告列在頁首裡面：量到實際高度前的預估佔位要加上公告那一行（h-9／sm:h-10）
const { getShownItems } = useAnnouncementDismissal()
const showAnnouncementBar = computed(() => !isOwnerOnlyPath(route.path))
const shownAnnouncements = computed(() => getShownItems(siteSettings.value))
const announcementShown = computed(() => showAnnouncementBar.value && shownAnnouncements.value.length > 0)

//pinan資料取用
const { allModelList, allfinishedModels } = storeToRefs(useMyModelStore())
//搜尋用的全站模型清單：沒在 SSR 載入清單的頁面，聚焦搜尋框時才在瀏覽器端抓
const { ensureModelList } = useFetchMyModels()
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