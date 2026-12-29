<template>
    <main>
        <NuxtLink to="/creator" class="mb-3 inline-flex items-center gap-1 text-sm text-steel-300 transition-colors hover:text-acent-300">
            <UIcon name="i-heroicons-arrow-left" class="h-4 w-4" />所有作者
        </NuxtLink>

        <template v-if="creator">
            <!-- 頻道資訊：封面橫幅＋頭像疊在左下、名稱、社群連結、簡介 -->
            <section class="overflow-hidden rounded-2xl bg-steel-900/60 ring-1 ring-steel-500/30" aria-labelledby="creator-name">
                <CreatorBanner :banner-url="creator.bannerUrl" sizes="100vw lg:1200px" />
                <div class="px-4 pb-5 sm:px-6">
                    <div class="flex flex-wrap items-end gap-x-4 gap-y-2">
                        <CreatorAvatar class="-mt-10 sm:-mt-14" :creator="creator" size-class="h-20 w-20 text-3xl sm:h-28 sm:w-28 sm:text-4xl" sizes="80px sm:112px" />
                        <div class="min-w-0 pb-1">
                            <h1 id="creator-name" class="break-words text-2xl font-black text-steel-50">{{ creator.name }}</h1>
                            <p class="text-sm text-steel-300">{{ works.length }} 件作品</p>
                        </div>
                    </div>
                    <ul v-if="linkItems.length" class="mt-4 flex flex-wrap gap-2" aria-label="社群連結">
                        <li v-for="link in linkItems" :key="link.key">
                            <a
                                :href="link.url"
                                target="_blank"
                                rel="noopener noreferrer nofollow"
                                class="inline-flex min-h-9 items-center gap-1 rounded-full bg-steel-800 px-3 py-1 text-sm text-steel-100 ring-1 ring-steel-500/40 transition-colors hover:bg-steel-700 hover:ring-acent-400/60"
                            >
                                <UIcon :name="link.key === 'website' ? 'i-heroicons-globe-alt' : 'i-heroicons-link'" class="h-4 w-4 shrink-0" />{{ link.label }}
                                <span class="sr-only">（另開新視窗）</span>
                            </a>
                        </li>
                    </ul>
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
                        <MyModelGalleryCard v-for="model in visibleWorks" :key="model.id" :model="model" />
                    </CardGrid>
                    <LoadMoreTrigger :has-more="hasMoreWorks" label="載入更多作品" @load="loadMoreWorks" />
                </template>
                <p v-else class="py-10 text-center text-steel-300">還沒有展示中的作品。</p>
            </section>
        </template>
        <div v-else-if="error?.statusCode === 404" class="py-20 text-center text-steel-300">
            <p class="mb-4">找不到這個頻道。</p>
            <UButton to="/creator" label="看看其他作者" color="primary" />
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
import { getCreatorLinkItems, getCreatorSeoDescription, isCreatorModel } from '~/utils/creator'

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

const linkItems = computed(() => creator.value ? getCreatorLinkItems(creator.value.links) : [])

// 作品沿用全站公開模型清單，最新完成的排前面
const { creators } = useCreators()
const { showcaseReadyModels } = useMyModel()
const works = computed<Model[]>(() => {
    const current = creator.value
    if (!current) return []
    return showcaseReadyModels.value
        .filter(model => isCreatorModel(model, current.id, creators.value))
        .sort((a, b) => new Date(b.finish_infos[0]?.finished_date ?? 0).getTime() - new Date(a.finish_infos[0]?.finished_date ?? 0).getTime())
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
