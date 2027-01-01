<template>
    <main>
        <NuxtLink to="/creator" class="mb-3 inline-flex items-center gap-1 text-sm text-steel-300 transition-colors hover:text-acent-300">
            <UIcon name="i-heroicons-arrow-left" class="h-4 w-4" />所有創作者
        </NuxtLink>

        <template v-if="creator">
            <!-- 頻道資訊：封面橫幅＋頭像疊在左下、名稱、社群連結、簡介 -->
            <section class="overflow-hidden rounded-2xl bg-steel-900/60 ring-1 ring-steel-500/30" aria-labelledby="creator-name">
                <CreatorBanner :banner-url="creator.bannerUrl" sizes="100vw lg:1200px" loading="eager" />
                <div class="px-4 pb-5 sm:px-6">
                    <div class="flex flex-wrap items-end gap-x-4 gap-y-2">
                        <CreatorAvatar class="-mt-10 sm:-mt-14" :creator="creator" size-class="h-20 w-20 text-3xl sm:h-28 sm:w-28 sm:text-4xl" sizes="80px sm:112px" />
                        <div class="min-w-0 pb-1">
                            <div class="flex items-center gap-3">
                                <h1 id="creator-name" class="min-w-0 break-words text-2xl font-black text-steel-50">{{ creator.name }}</h1>
                                <ShareButton class="shrink-0" :name="creator.name" />
                            </div>
                            <p class="text-sm text-steel-300">{{ works.length }} 件作品</p>
                        </div>
                    </div>
                    <CreatorLinks class="mt-4" :links="creator.links" />
                    <ExpandableContent v-if="!isBlankRichText(creator.bio)" class="mt-4 max-w-[40em]" :collapsed-rem="10">
                        <RichTextViewer :content="creator.bio" class="leading-relaxed text-steel-200" />
                    </ExpandableContent>
                </div>
            </section>

            <!-- 作品：有完成照、作者是這個頻道的模型（模型有多位作者時，只要其中一筆是這個頻道就列入） -->
            <section class="mt-8" aria-label="作品">
                <SectionTitle title="作品" icon="i-heroicons-sparkles" />
                <template v-if="works.length">
                    <CardGrid>
                        <MyModelGalleryCard v-for="model in visibleWorks" :key="model.id" :model="model" :hide-author-creator-id="creator.id" />
                    </CardGrid>
                    <LoadMoreTrigger :has-more="hasMoreWorks" label="載入更多作品" @load="loadMoreWorks" />
                </template>
                <p v-else-if="modelListLoaded" class="py-10 text-center text-steel-300">還沒有展示中的作品。</p>
            </section>
        </template>
        <div v-else-if="error?.statusCode === 404" class="py-20 text-center text-steel-300">
            <p class="mb-4">找不到這個頻道。</p>
            <UButton to="/creator" label="看看其他創作者" color="primary" />
        </div>
        <!-- 載入中骨架 -->
        <div v-else class="animate-pulse motion-reduce:animate-none" role="status" aria-label="載入中">
            <div class="aspect-[16/5] w-full rounded-2xl bg-steel-800" />
            <div class="mt-4 h-6 w-40 rounded bg-steel-800" />
            <div class="mt-2 h-4 w-24 rounded bg-steel-800" />
        </div>
    </main>
</template>

<script setup lang="ts">
import useCreatorAPI from '~/composables/api/useCreatorAPI'
import type { Model } from '~/types/model'
import { getCreatorSeoDescription, getCreatorWorks } from '~/utils/creator'

const route = useRoute()
const slug = String(route.params.slug ?? '')

// 頻道資料單獨抓；lazy 不擋瀏覽器端換頁，SSR 等資料抓完並在找不到時回 404 狀態碼
const { usePublicCreator } = useCreatorAPI()
const creatorFetch = usePublicCreator(slug)
const { data: creator, error } = creatorFetch
if (import.meta.server) {
    await creatorFetch
    if (error.value?.statusCode === 404) setResponseStatus(useRequestEvent()!, 404)
}

// 作品沿用全站公開模型清單，最新完成的排前面
const { creators } = useCreators()
const { showcaseReadyModels } = useMyModel()
//瀏覽器端換頁過來、清單還在載入時不顯示「還沒有作品」
const { modelListLoaded } = useFetchMyModels()
const works = computed<Model[]>(() => {
    const current = creator.value
    if (!current) return []
    return getCreatorWorks(showcaseReadyModels.value, current.id, creators.value)
})
const { visibleItems: visibleWorks, hasMore: hasMoreWorks, loadMore: loadMoreWorks } = useIncrementalList(works, {
    stateKey: `creator-works-visible-count-${slug}`,
})

const { creatorImageSrc } = useCreators()
usePageSeo(() => {
    const current = creator.value
    if (!current) return { title: error.value?.statusCode === 404 ? '找不到頻道' : undefined }
    const image = creatorImageSrc(current.bannerUrl || current.avatarUrl)
    return { title: current.name, description: getCreatorSeoDescription(current), image: image || undefined }
})
</script>
