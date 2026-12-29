<template>
    <main>
        <SectionTitle title="創作者" icon="i-heroicons-paint-brush" />
        <ul v-if="creators.length" class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <li v-for="creator in creators" :key="creator.id">
                <NuxtLink
                    :to="`/creator/${creator.slug}`"
                    class="group block h-full overflow-hidden rounded-xl bg-steel-900/60 ring-1 ring-steel-500/30 transition hover:-translate-y-1 hover:ring-acent-400/60 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                >
                    <CreatorBanner :banner-url="creator.bannerUrl" sizes="100vw sm:50vw lg:400px" />
                    <div class="flex items-end gap-3 px-4 pb-4">
                        <CreatorAvatar class="-mt-8" :creator="creator" size-class="h-16 w-16 text-2xl" sizes="64px" />
                        <div class="min-w-0 pb-1">
                            <TruncateText class="font-bold text-steel-50 group-hover:text-acent-300" :text="creator.name" />
                            <p class="text-xs text-steel-300">{{ workCount(creator.id) }} 件作品</p>
                        </div>
                    </div>
                </NuxtLink>
            </li>
        </ul>
        <p v-else-if="creatorsLoaded" class="py-20 text-center text-steel-300">目前還沒有創作者頻道。</p>
    </main>
</template>

<script setup lang="ts">
import { isCreatorModel } from '~/utils/creator'

// 作者列表：所有作者頻道（依排序），點進頻道頁看作品
const { creators, creatorsLoaded } = useCreators()
const { showcaseReadyModels } = useMyModel()

function workCount(creatorId: number) {
    return showcaseReadyModels.value.filter(model => isCreatorModel(model, creatorId, creators.value)).length
}

usePageSeo(() => ({ title: '創作者', description: '認識在這裡展示模型作品的創作者與團隊，看看他們的完成作品。' }))
</script>
