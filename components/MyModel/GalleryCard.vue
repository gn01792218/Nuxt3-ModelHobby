<template>
    <ShowcaseCard
        class="relative cursor-pointer transition-transform duration-150 hover:-translate-y-1"
        @click="navergateToGallery(model.id)"
    >
        <!-- 圖片區：固定比例 + object-cover，避免圖片被拉伸變形 -->
        <div class="relative aspect-[4/3] w-full overflow-hidden bg-olive-950">
            <ModelCoverImage :model="model" sizes="50vw sm:33vw lg:300px" />
            <div class="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-olive-950/95 to-transparent" />
            <VideoBadge v-if="hasModelVideo(model)" class="absolute bottom-2 right-2" />
            <FavoriteButton class="absolute top-2 right-2 z-10 flex min-h-11 min-w-11 items-center justify-center rounded-sm bg-olive-950/80 px-2 py-1 text-orange-400 ring-1 ring-olive-600/60" :model="model" />
        </div>

        <!-- 資訊區：撐滿剩餘高度，販售中按鈕用 mt-auto 推到底部，同一列卡片的按鈕對齊 -->
        <div class="flex flex-1 flex-col p-2 sm:p-3">
            <TruncateText class="text-sm sm:text-base font-black uppercase tracking-wide text-olive-50" :text="getModelDisplayName(model)" />
            <ModelTagChips class="mt-2" :model="model" />
            <!-- 作者跟封面照一樣取第一筆完成作品；在該作者自己的區塊裡（頻道頁、作者小卡）不重複顯示 -->
            <AuthorLinks v-if="showAuthor" class="mt-2 text-xs text-olive-300" :authors="coverAuthor ? [coverAuthor] : []" />
            <!-- 這款模型有上架中的商品時，直接前往商品頁（多件時最低價那件）；阻止冒泡，避免同時觸發卡片的前往展示頁 -->
            <!-- 有外部平台比價時，按鈕上方顯示劃掉的平台售價與省下金額 -->
            <div v-if="saleListing" class="mt-auto space-y-1 pt-2">
                <ShopPlatformSaving :price="saleListing.price" :platform-prices="saleListing.platformPrices" />
                <NuxtLink
                    :to="`/shop/${saleListing.id}`"
                    class="flex w-full items-center justify-center gap-1 rounded-sm bg-main-700 px-2 py-1.5 text-xs font-bold text-main-50 ring-1 ring-main-500/60 transition-colors hover:bg-main-600 sm:text-sm"
                    @click.stop
                >
                    <UIcon name="i-heroicons-shopping-bag" class="h-4 w-4 shrink-0" />
                    <span class="truncate">販售中 NT$ {{ saleListing.price.toLocaleString('en-US') }}</span>
                    <UIcon name="i-heroicons-arrow-right" class="h-3.5 w-3.5 shrink-0" />
                </NuxtLink>
            </div>
        </div>
    </ShowcaseCard>
</template>

<script setup lang="ts">
import { type Model } from "~/types/model"

const props = defineProps<{
    model:Model,
    hideAuthorCreatorId?: number //封面作者是這個頻道時不顯示作者（已經在該頻道的區塊裡）
}>()

const { navergateToGallery } = useMyModel()
const { modelCoverAuthor } = useCreators()
const coverAuthor = computed(() => modelCoverAuthor(props.model))
const showAuthor = computed(() => !props.hideAuthorCreatorId || coverAuthor.value?.creator?.id !== props.hideAuthorCreatorId)
const { getSaleListing } = useSaleListings()
const saleListing = computed(() => getSaleListing(props.model.id))

</script>
