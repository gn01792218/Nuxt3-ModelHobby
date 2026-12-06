<template>
    <div v-if="currentModel">
        <div class="flex items-center justify-center gap-3 border-b-2 border-b-primary-950 pb-2 mb-1">
            <h1 class="text-center text-primary-100 font-bold text-xl">
                {{ getModelDisplayName(currentModel) }}
            </h1>
            <FavoriteButton :model="currentModel" />
        </div>
        <p class="text-center text-xs text-primary-500 mb-3">作者：{{ authorName }}</p>
        <!-- 模型資訊標籤：點了帶到首頁展示列表的對應篩選 -->
        <ul v-if="infoTags.length" class="mb-4 flex flex-wrap justify-center gap-2" aria-label="模型資訊">
            <li v-for="tag in infoTags" :key="tag.label">
                <component
                    :is="tag.query ? NuxtLink : 'span'"
                    v-bind="tag.query ? { to: { path: '/', query: tag.query, hash: '#explore' } } : {}"
                    class="inline-flex items-center gap-1 rounded-full bg-steel-900/60 px-3 py-1 text-xs text-steel-100 ring-1 ring-steel-500/30"
                    :class="tag.query ? 'transition-colors hover:bg-steel-800 hover:ring-acent-400/60' : ''"
                >
                    <span class="text-steel-300">{{ tag.label }}</span>{{ tag.value }}
                </component>
            </li>
        </ul>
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
        <!-- 兩個以上塗裝時提供快速跳轉 -->
        <nav v-if="currentModel.finish_infos.length > 1" class="mb-4 flex flex-wrap justify-center gap-2" aria-label="塗裝快速跳轉">
            <a
                v-for="finish_info, index in currentModel.finish_infos"
                :key="finish_info.id"
                :href="`#finish-${finish_info.id}`"
                class="rounded-full bg-olive-800 px-3 py-1 text-sm text-olive-50 ring-1 ring-olive-400/30 transition-colors hover:bg-olive-700"
            >
                {{ getFinishInfoLabel(finish_info, index) }}
            </a>
        </nav>
        <div class="space-y-5">
            <MyModelFinishInfoSection v-for="finish_info, index in currentModel.finish_infos" :key="finish_info.id" :finish-info="finish_info" :index="index" />
        </div>

        <section v-if="sameTypeModels.length || sameBrandModels.length || sameScaleModels.length" class="mt-8">
            <SectionTitle title="探索更多" icon="i-heroicons-sparkles" />
            <div v-if="sameTypeModels.length" class="mt-4">
                <p class="mb-2 text-sm font-bold text-primary-300">同類別模型({{ currentModel.type }})</p>
                <CardGrid>
                    <MyModelGalleryCard v-for="model in sameTypeModels" :key="model.id" :model="model" />
                </CardGrid>
            </div>
            <div v-if="sameBrandModels.length" class="mt-6">
                <p class="mb-2 text-sm font-bold text-primary-300">同品牌模型({{ currentModel.brand }})</p>
                <CardGrid>
                    <MyModelGalleryCard v-for="model in sameBrandModels" :key="model.id" :model="model" />
                </CardGrid>
            </div>
            <div v-if="sameScaleModels.length" class="mt-6">
                <p class="mb-2 text-sm font-bold text-primary-300">同比例模型({{ currentModel.scale }})</p>
                <CardGrid>
                    <MyModelGalleryCard v-for="model in sameScaleModels" :key="model.id" :model="model" />
                </CardGrid>
            </div>
        </section>
    </div>
    <GallerySkeketon v-else />
</template>

<script setup lang="ts">
import GallerySkeketon from '~/components/MyModel/GallerySkeketon.vue'

const NuxtLink = resolveComponent('NuxtLink')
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
const infoTags = computed(() => currentModel.value ? getModelInfoTags(currentModel.value) : [])
</script>