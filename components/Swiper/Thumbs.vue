<template>
    <Swiper class="w-full max-w-[1280px] h-[250px] md:h-[400px] mb-2 md:mb-5" :class="mainClass"
        :modules="[SwiperThumbs, SwiperPagination, SwiperController, SwiperMousewheel]"
        @swiper="setMainSwiper"
        @activeIndexChange="onMainSwiperActiveIndexChange"
        :thumbs="{ swiper: thumbsSwiper }"
        :style="{
            '--swiper-navigation-color': '#fff',
            '--swiper-pagination-color': '#fff',
        }"
        :pagination="{
            clickable: true
        }"
        :mousewheel="{ forceToAxis: true, releaseOnEdges: true }"
        :spaceBetween="10">
        <!-- 影片排在最前面（跟蝦皮一樣先看到影片）；不開放大檢視，換到別張時停止播放 -->
        <SwiperSlide class="relative" v-for="videoId, index in videoIds" :key="`yt-${videoId}`">
            <YouTubeFacade :video-id="videoId" :title="`${videoTitle} ${index + 1}`" :active="currentIndex === index" />
        </SwiperSlide>
        <SwiperSlide class="relative" v-for="slide, index in sliderItems" :key="slide" @click="processOpenImgPanel()">
            <!-- 第一張是首屏主圖不懶載入，其餘滑到才需要，懶載入 -->
            <NuxtImg :modifiers="{rotate: null}" :loading="index === 0 ? 'eager' : 'lazy'" class="w-full h-full object-contain" format="webp" sizes="250px md:400px" :src="getModelFinishImagePublicUrl(slide)" :alt="slide"/>
        </SwiperSlide>
    </Swiper>
    <Swiper class="border-2 w-full h-[87px] max-w-[1280px] sm:h-[150px] md:h-[200px] swiper-thumbs " :class="thumbsClass"
        :modules="[SwiperFreeMode, SwiperThumbs, SwiperPagination, SwiperNavigation, SwiperMousewheel]"
        @swiper="setThumbsSwiper"
        :navigation="true"
        :mousewheel="{ forceToAxis: true, releaseOnEdges: true }"
        :spaceBetween="10"
        :slidesPerView="4"
        :breakpoints="thumbsPerViewMd ? { 768: { slidesPerView: thumbsPerViewMd } } : undefined"
        :freeMode="true"
        :watchSlidesProgress="true">
        <SwiperSlide class="relative cursor-pointer bg-black" v-for="videoId, index in videoIds" :key="`yt-${videoId}`">
            <img class="w-full h-full object-cover opacity-50 hover:opacity-100" :src="getYouTubeThumbnailUrl(videoId)" :alt="`${videoTitle} ${index + 1}`" loading="lazy" decoding="async" referrerpolicy="no-referrer" />
            <UIcon name="i-heroicons-play-circle-solid" class="pointer-events-none absolute left-1/2 top-1/2 h-8 w-8 -translate-x-1/2 -translate-y-1/2 text-white drop-shadow sm:h-10 sm:w-10" />
        </SwiperSlide>
        <SwiperSlide class="relative cursor-pointer" v-for="slide, index in sliderItems" :key="slide">
            <NuxtImg :loading="index === 0 ? 'eager' : 'lazy'" class="w-full h-full opacity-50 hover:opacity-100" format="webp" sizes="87px sm:150px md:200px" :src="getModelFinishImagePublicUrl(slide)" :alt="slide"/>
        </SwiperSlide>
    </Swiper>
    <UModal class="w-full flex items-center" v-model="openImgPanel"
    :ui="{
        container: 'items-center',
        width: 'w-full sm:max-w-2xl',
        padding: 'px-0 sm:p-0',
        overlay: {
            background: 'bg-gray-900/95 dark:bg-gray-900/95',
        },
        background: 'bg-transparent dark:bg-transparent',
    }"
    >
        <!-- 放大檢視只有圖片：主輪播前面還有影片，張數不同，不用 controller 連動；開啟時從對應的圖片開始，換頁時讓主輪播跟著到同一張（都要扣掉/加回影片張數） -->
        <Swiper class="w-full"
            :modules="[SwiperPagination, SwiperZoom, SwiperMousewheel]"
            :initialSlide="Math.max(currentIndex - videoIds.length, 0)"
            @activeIndexChange="(swiper: any) => mainSwiper?.slideTo(swiper.activeIndex + videoIds.length)"
            :style="{
                '--swiper-navigation-color': '#fff',
                '--swiper-pagination-color': '#fff',
            }"
            :pagination="{
                clickable: true
            }"
            :mousewheel="{ forceToAxis: true, releaseOnEdges: true }"
            :spaceBetween="10"
            :zoom="true"
            :autoHeight="true"
            >
            <SwiperSlide class="w-full h-full" v-for="slide in sliderItems" :key="slide">
                <NuxtImg :modifiers="{rotate: null}" :placeholder= "15" class="w-full h-full object-contain" format="webp" sizes="400px md:672px" :quality="100" :src="getModelFinishImagePublicUrl(slide)" :alt="slide"/>
            </SwiperSlide>
        </Swiper>
    </UModal>
</template>

<script setup lang="ts">
import { getYouTubeThumbnailUrl } from '~/utils/youtube'

// sliderItems：圖片檔名；videos：YouTube 影片 ID，排在圖片前面（只有影片時 sliderItems 傳空陣列）
// mainClass/thumbsClass：額外加在主圖與縮圖列上的 class（例如商品頁把兩者放進父層格線的不同位置）
// thumbsPerViewMd：md 以上每排顯示幾張縮圖（縮圖列較寬時加大），不給則維持 4 張
// videoTitle：影片的無障礙標題前綴（後面接序號）
const props = withDefaults(defineProps<{
    sliderItems: string[]
    videos?: string[]
    mainClass?: string
    thumbsClass?: string
    thumbsPerViewMd?: number
    videoTitle?: string
}>(), {
    videos: () => [],
    videoTitle: '模型影片',
})

// 同一支影片重複時只顯示一次，避免 key 重複
const videoIds = computed(() => [...new Set(props.videos)])

const { getModelFinishImagePublicUrl } = useMyModelImg()
const {
    openImgPanel,
    thumbsSwiper,
    mainSwiper,
    currentIndex,
    setThumbsSwiper,
    setMainSwiper,
    processOpenImgPanel,
    onMainSwiperActiveIndexChange
    } = useThumbSwiper()
</script>
