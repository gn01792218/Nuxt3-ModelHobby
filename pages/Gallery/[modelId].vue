<template>
    <div v-if="currentModel">
        <div class="flex items-center justify-center gap-3 border-b-2 border-b-primary-950 pb-2 mb-1">
            <h1 class="text-center text-primary-100 font-bold text-xl">
                {{ getModelDisplayName(currentModel) }}
            </h1>
            <FavoriteButton :model="currentModel" />
        </div>
        <p class="text-center text-xs text-primary-500 mb-3">作者：{{ authorName }}</p>
        <!-- 沒有任何完成照片（例如從商品頁收藏的未組裝模型）：顯示主圖，並引導前往選購或聯絡賣家 -->
        <section v-if="!hasGallery" class="mx-auto mb-6 max-w-xl">
            <div v-if="currentModel.main_img" class="relative mb-4 aspect-[4/3] w-full overflow-hidden rounded-md bg-olive-950">
                <NuxtImg class="absolute inset-0 h-full w-full object-contain" :modifiers="{rotate: null}" format="webp" sizes="100vw sm:576px" :src="getModelMainImagePublicUrl(currentModel.main_img)" :alt="getModelDisplayName(currentModel)" />
            </div>
            <div class="rounded-xl bg-steel-900/60 p-4 text-center ring-1 ring-steel-500/30 sm:p-6">
                <template v-if="saleListing">
                    <p class="mb-4 font-bold text-steel-100">此為組裝模型，可以前往選購</p>
                    <ShopSaleButton :to="`/shop/${saleListing.id}`" :label="`前往選購 NT$ ${saleListing.price.toLocaleString('en-US')}`" />
                </template>
                <template v-else>
                    <p class="font-bold text-steel-100">這款模型目前沒有販售</p>
                    <p class="mt-1 text-sm text-steel-400">可以先逛逛其他商品，或聯絡賣家詢問是否能販售。</p>
                    <div class="mt-4 flex flex-wrap justify-center gap-3">
                        <UButton to="/shop" icon="i-heroicons-shopping-bag" label="逛逛其他商品" color="primary" />
                        <UButton icon="i-heroicons-chat-bubble-left-right" label="聯絡賣家詢問" color="primary" variant="outline" @click="showContactSeller = true" />
                    </div>
                    <ShopContactSellerModal
                        v-model="showContactSeller"
                        title="詢問是否能販售"
                        :intro="`想購買「${getModelDisplayName(currentModel)}」，請透過以下方式聯絡賣家詢問是否能販售。`"
                    />
                </template>
            </div>
        </section>
        <div v-else-if="saleListing" class="mb-4 flex justify-center">
            <ShopSaleButton :to="`/shop/${saleListing.id}`" :label="`此模型販售中 NT$ ${saleListing.price.toLocaleString('en-US')}`" />
        </div>
        <!-- id 給商品頁「看這件商品的完成作品」用網址錨點（#finish-完成資訊id）直接捲到對應塗裝；scroll-mt 避開固定的頁首 -->
        <section v-for="finish_info, index in currentModel.finish_infos" :id="`finish-${finish_info.id}`" :key="finish_info.id" class="mb-5 scroll-mt-28">
            <p class="text-black font-bold text-lg mb-2 text-center bg-primary-300">
                <span v-if="finish_info.title">
                    塗裝{{ index + 1 }} :
                </span>
                 {{ finish_info.title }}
            </p>
            <RichTextViewer :content="finish_info.description" class="text-primary-500 mb-5 mx-auto w-fit max-w-full text-left" />
            <SwiperThumbs :slider-items="finish_info.gallery" />
            <p class=" text-xs text-primary-500 text-end mt-2">
                完成於 : {{ formateDateYYYYMM(finish_info.finished_date, '-') }}
            </p>
        </section>

        <section v-if="sameTypeModels.length || sameBrandModels.length || sameScaleModels.length" class="mt-8">
            <SectionTitle title="探索更多" icon="i-heroicons-sparkles" />
            <div v-if="sameTypeModels.length" class="mt-4">
                <p class="mb-2 text-sm font-bold text-primary-300">同類別模型({{ currentModel.type }})</p>
                <div class="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-4 lg:gap-6">
                    <MyModelGalleryCard v-for="model in sameTypeModels" :key="model.id" :model="model" />
                </div>
            </div>
            <div v-if="sameBrandModels.length" class="mt-6">
                <p class="mb-2 text-sm font-bold text-primary-300">同品牌模型({{ currentModel.brand }})</p>
                <div class="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-4 lg:gap-6">
                    <MyModelGalleryCard v-for="model in sameBrandModels" :key="model.id" :model="model" />
                </div>
            </div>
            <div v-if="sameScaleModels.length" class="mt-6">
                <p class="mb-2 text-sm font-bold text-primary-300">同比例模型({{ currentModel.scale }})</p>
                <div class="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-4 lg:gap-6">
                    <MyModelGalleryCard v-for="model in sameScaleModels" :key="model.id" :model="model" />
                </div>
            </div>
        </section>
    </div>
    <GallerySkeketon v-else />
</template>

<script setup lang="ts">
import GallerySkeketon from '~/components/MyModel/GallerySkeketon.vue'

const { formateDateYYYYMM } = useDate()
const { modelId, currentModel, sameTypeModels, sameBrandModels, sameScaleModels } = useMyModel()
const { loadSkeleton } = useSkeleton()
const { authorName } = useModelAuthor()

// 該模型有上架中的商品時顯示販售中按鈕，多筆時連到最低價那筆（與模型卡片共用 useSaleListings）
const { getSaleListing } = useSaleListings()
const saleListing = computed(() => getSaleListing(modelId))
// 沒有任何完成照片時改顯示主圖與選購/詢問引導（跟首頁「有完成照才展示」用同一個判斷）
const hasGallery = computed(() => !!currentModel.value && hasFinishedGallery(currentModel.value))
const { getModelMainImagePublicUrl } = useMyModelImg()
const showContactSeller = ref(false)
</script>