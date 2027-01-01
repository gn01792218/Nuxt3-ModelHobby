<template>
  <Swiper
    class="swiper-base relative banner-clip-path h-[300px] md:h-[500px]"
    :modules="[ SwiperAutoplay, SwiperPagination, SwiperNavigation, SwiperEffectCoverflow]"
    :navigation="useNavergation"
    :pagination="usePagination"
    :slides-per-view="sliderPreview"
    :centeredSlides="true"
    :loop="true"
    :autoplay="{
      delay: 7000,
      disableOnInteraction: true,
    }"
    :effect="'coverflow'"
    :coverflowEffect="{
      rotate: 50,
      stretch: 0,
      depth: 100,
      modifier: 1,
      slideShadows: true,
    }"
    
  >
    <SwiperSlide v-for="(slide, index) in sliderItems" :key="slide.id" class="relative cursor-pointer"  @click="handleClick(slide.id)">
      <!-- 只有第一張是首屏主圖（LCP）：preload＋高優先、不懶載入；其餘輪播到才需要，懶載入避免跟首屏搶頻寬 -->
      <NuxtImg :modifiers="{rotate: null}" :preload="index === 0 ? { fetchPriority: 'high' } : false" :loading="index === 0 ? 'eager' : 'lazy'" :fetchpriority="index === 0 ? 'high' : undefined" class="w-full h-full object-contain" format="webp" sizes='100vw md:500px' :src="getModelFinishImagePublicUrl(slide.finish_infos[0].gallery[0])" :alt="getModelDisplayName(slide)"/>
      <div class="w-[300px] flex justify-center absolute top-1/2 translate-y-[-50%] right-1/2 translate-x-[50%] opacity-70 bg-primary-900 py-2 px-5 rounded-md hover:opacity-90">
        <TruncateText class="text-white" :text="getModelDisplayName(slide)" />
      </div>
    </SwiperSlide>
  </Swiper>
</template>
<script setup lang="ts">
import { type Model } from "~/types/model"

defineProps<{
  sliderItems:Model[]
}>()

const { getModelFinishImagePublicUrl } = useMyModelImg()
const { navergateToGallery } = useMyModel()

const usePagination = {
  clickable: true,
  dynamicBullets: true,
}
const useNavergation = true
const sliderPreview = ref(1)

onMounted(()=>{
  init()
})

function init(){
  handleWindowResize()
  window.addEventListener('resize', ()=>{
    handleWindowResize()
  });
}

function handleWindowResize() {
  const windowClientWidth=document.documentElement.clientWidth
  sliderPreview.value=1
  if(windowClientWidth>=640) sliderPreview.value=2
  if(windowClientWidth>=1280) sliderPreview.value=3
}

function handleClick(id:number){
    navergateToGallery(id)
}
</script>