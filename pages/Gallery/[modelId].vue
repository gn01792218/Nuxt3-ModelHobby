<template>
    <div v-if="currentModel">
        <div class="flex items-center justify-center gap-3 border-b-2 border-b-primary-950 pb-2 mb-1">
            <h1 class="text-center text-primary-100 font-bold text-xl">
                {{ getModelDisplayName(currentModel) }}
            </h1>
            <ShareButton :name="pageTitle" />
            <FavoriteButton :model="currentModel" />
        </div>
        <AuthorLinks class="text-center text-xs text-primary-500 mb-3" :authors="authors" />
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
                    <p class="mt-1 text-sm text-steel-400">{{ canInquire ? '可以先逛逛其他商品，或聯絡賣家詢問是否能販售。' : '可以先逛逛其他商品。' }}</p>
                    <div class="mt-4 flex flex-wrap justify-center gap-3">
                        <UButton to="/shop" icon="i-heroicons-shopping-bag" label="逛逛其他商品" color="primary" />
                        <UButton v-if="canInquire" icon="i-heroicons-chat-bubble-left-right" label="聯絡賣家詢問" color="primary" variant="outline" @click="showContactSeller = true" />
                    </div>
                </template>
            </div>
        </section>
        <div v-else-if="saleListing" class="mb-4 flex justify-center">
            <ShopSaleButton :to="`/shop/${saleListing.id}`" :label="`此模型販售中 NT$ ${saleListing.price.toLocaleString('en-US')}`" />
        </div>
        <!-- 有完成照但沒有上架：在販售中按鈕的位置改放詢問按鈕 -->
        <div v-else-if="canInquire" class="mb-4 flex flex-col items-center gap-2 text-center">
            <p class="text-sm text-steel-300">這件作品目前沒有上架販售</p>
            <UButton icon="i-heroicons-chat-bubble-left-right" label="聯絡賣家詢問是否能購買" color="primary" variant="outline" @click="showContactSeller = true" />
        </div>
        <ShopContactSellerModal
            v-if="canInquire"
            v-model="showContactSeller"
            title="詢問是否能販售"
            :intro="`想購買「${getModelDisplayName(currentModel)}」，請複製下方訊息，透過以下方式傳給賣家詢問是否能販售。`"
            :build-message="(_info, url) => buildModelInquiryMessage(currentModel!, url)"
        />
        <!-- 模型本身的影片（例如開箱、介紹），排在各塗裝前面 -->
        <section v-if="currentModel.videos?.length" class="mb-5 rounded-2xl bg-steel-900/60 p-3 ring-1 ring-steel-500/30 sm:p-5" aria-labelledby="model-videos-title">
            <h2 id="model-videos-title" class="mb-3 flex items-center gap-2 text-lg font-bold text-steel-50">
                <UIcon name="i-heroicons-play-circle" class="text-acent-400" /> 影片
            </h2>
            <div class="min-w-0">
                <SwiperThumbs :slider-items="[]" :videos="currentModel.videos" :video-title="`${getModelDisplayName(currentModel)}影片`" />
            </div>
        </section>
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
            <!-- 作者不只一位時，各塗裝標出自己的作者 -->
            <MyModelFinishInfoSection v-for="finish_info in currentModel.finish_infos" :key="finish_info.id" :finish-info="finish_info" :author="authors.length > 1 ? finishInfoAuthor(finish_info) : null" />
        </div>

        <!-- 作者小卡：每位有頻道的作者各一張，依塗裝順序；沒有頻道的作者只在標題下顯示名稱 -->
        <div v-if="authorCreators.length" class="mt-8 space-y-4">
            <CreatorAuthorCard v-for="creator in authorCreators" :key="creator.id" :creator="creator" :current-model-id="currentModel.id" />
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
    <div v-else-if="error?.statusCode === 404" class="py-20 text-center text-steel-300">
        <p class="mb-4">找不到這個模型，可能已經刪除。</p>
        <UButton to="/" label="回首頁看其他作品" color="primary" />
    </div>
    <GallerySkeketon v-else />
</template>

<script setup lang="ts">
import GallerySkeketon from '~/components/MyModel/GallerySkeketon.vue'
import { useMyModelStore } from '~/store/useMyModelStore'
import useMyModelsAPI from '~/composables/api/useMyModelsAPI'
import { ModelStatus, type Model } from '~/types/model'
import { isAllInStatus } from '~/utils/modelStatus'
import { formatAuthorNames, withAuthorNames } from '~/utils/creator'

const NuxtLink = resolveComponent('NuxtLink')
const { modelId, showcaseReadyModels } = useMyModel()
const { modelAuthors, finishInfoAuthor } = useCreators()
const authors = computed(() => currentModel.value ? modelAuthors(currentModel.value) : [])
// 頁面標題與分享文字：「名稱 by 創作者」
const pageTitle = computed(() => currentModel.value ? withAuthorNames(getModelDisplayName(currentModel.value), authors.value) : '')
const authorCreators = computed(() => authors.value.flatMap(author => author.creator ? [author.creator] : []))
const { usePublicModel } = useMyModelsAPI()
const { allModelList } = storeToRefs(useMyModelStore())
const { addModel } = useMyModelStore()

// 完成描述等詳細資料不在全站清單裡，單獨抓這一筆；抓到前先用清單裡的同一筆顯示（從首頁點進來可以立刻看到標題與照片）
// 收藏數以 store 為準：FavoriteButton 更新的是 store
const detailFetch = usePublicModel(modelId)
const { data: detailModel, error } = detailFetch
//找不到模型時 SSR 回真正的 404 狀態碼（不然搜尋引擎會當成內容很少的正常頁面）；只在伺服器等，不擋瀏覽器端換頁
if (import.meta.server) {
    await detailFetch
    if (error.value?.statusCode === 404) setResponseStatus(useRequestEvent()!, 404)
}
const listModel = computed(() => allModelList.value.find((model: Model) => model.id === modelId))
const currentModel = computed<Model | undefined>(() => {
    if (!detailModel.value) return listModel.value
    return listModel.value ? { ...detailModel.value, favoriteCount: listModel.value.favoriteCount } : detailModel.value
})
// 清單裡沒有的模型（沒有完成照、沒上架、沒人收藏）補進 store，收藏按鈕才更新得到
watch(detailModel, (model) => {
    if (import.meta.client && model && allModelList.value.length && !listModel.value) addModel(model)
}, { immediate: true })

// 探索更多：同類別/同品牌/同比例的其他已完成模型，隨機取 12 筆
// 隨機種子用 useState 產生：SSR 時在伺服器產生並隨頁面傳到瀏覽器，兩邊洗牌結果一致（不會水合不一致），每次開頁都不同；各區用不同的種子偏移
const relatedSeed = useState(`gallery-related-seed-${modelId}`, createRandomSeed)
const sameTypeModels = computed(() => pickRelatedModels(showcaseReadyModels.value, currentModel.value, 'type', relatedSeed.value, 12))
const sameBrandModels = computed(() => pickRelatedModels(showcaseReadyModels.value, currentModel.value, 'brand', relatedSeed.value + 1, 12))
const sameScaleModels = computed(() => pickRelatedModels(showcaseReadyModels.value, currentModel.value, 'scale', relatedSeed.value + 2, 12))

// 該模型有上架中的商品時顯示販售中按鈕，多筆時連到最低價那筆（與模型卡片共用 useSaleListings）
const { getSaleListing, saleListingsLoaded } = useSaleListings()
const saleListing = computed(() => getSaleListing(modelId))
// 可以詢問是否能購買：確定沒有上架中的商品，且不是所有購買紀錄都已賣出（手上沒有就不讓人問）；
// 購買紀錄狀態只在展示頁單獨抓的公開詳細資料裡（全站清單沒有），抓到前不顯示
const canInquire = computed(() => !!detailModel.value && saleListingsLoaded.value && !saleListing.value
    && !isAllInStatus(detailModel.value, ModelStatus.已賣出))
// 沒有任何完成照片時改顯示主圖與選購/詢問引導（跟首頁「有完成照才展示」用同一個判斷）
const hasGallery = computed(() => !!currentModel.value && hasFinishedGallery(currentModel.value))
const { getModelMainImagePublicUrl, getModelFinishImagePublicUrl } = useMyModelImg()
const showContactSeller = ref(false)
const infoTags = computed(() => currentModel.value ? getModelInfoTags(currentModel.value) : [])

// SEO：標題、描述、分享預覽圖（第一張完成照，沒有就用主圖）
usePageSeo(() => {
    const model = currentModel.value
    if (!model) return { title: error.value?.statusCode === 404 ? '找不到模型' : undefined }
    const name = getModelDisplayName(model)
    const tags = infoTags.value.map(tag => tag.value).join('、')
    const coverImg = model.finish_infos[0]?.gallery[0]
    return {
        title: pageTitle.value,
        description: `${name}的模型完成作品${tags ? `（${tags}）` : ''}${authors.value.length ? `，創作者：${formatAuthorNames(authors.value)}` : ''}。`,
        image: coverImg ? getModelFinishImagePublicUrl(coverImg) : model.main_img ? getModelMainImagePublicUrl(model.main_img) : undefined,
    }
})
</script>
