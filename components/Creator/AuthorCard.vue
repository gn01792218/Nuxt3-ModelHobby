<template>
    <section class="rounded-2xl bg-steel-900/60 p-3 ring-1 ring-steel-500/30 sm:p-5" :aria-labelledby="`author-card-${creator.id}`">
        <!-- 頻道資訊：頭像、名稱、作品數，右側前往頻道 -->
        <div class="flex flex-wrap items-center gap-3">
            <NuxtLink :to="channelPath" class="shrink-0" tabindex="-1" aria-hidden="true">
                <CreatorAvatar :creator="creator" size-class="h-14 w-14 text-xl sm:h-16 sm:w-16 sm:text-2xl" sizes="64px" />
            </NuxtLink>
            <div class="min-w-0 flex-1">
                <p class="text-xs text-steel-300">關於創作者</p>
                <h2 :id="`author-card-${creator.id}`" class="break-words text-lg font-bold text-steel-50">
                    <NuxtLink :to="channelPath" class="transition-colors hover:text-acent-300">{{ creator.name }}</NuxtLink>
                </h2>
                <p class="text-xs text-steel-300">{{ totalWorks }} 件作品</p>
            </div>
            <UButton :to="channelPath" label="前往頻道" trailing-icon="i-heroicons-arrow-right" color="primary" variant="outline" size="sm" />
        </div>

        <!-- 簡介摘要與社群連結：頻道詳細資料抓到才顯示 -->
        <p v-if="bioExcerpt" class="mt-3 max-w-[40em] text-sm leading-relaxed text-steel-200">{{ bioExcerpt }}</p>
        <CreatorLinks v-if="detail" class="mt-3" :links="detail.links" />

        <!-- 同一位作者的其他作品：最新完成的幾件（依螢幕寬度 4～6 件），排除正在看的這件 -->
        <div v-if="otherWorks.length" class="mt-4">
            <p class="mb-2 text-sm font-bold text-primary-300">{{ creator.name }}的其他作品</p>
            <!-- 用迷你卡片一列排完，跟下方「探索更多」的展示卡片區隔，也不佔太多版面；一列的件數隨螢幕寬度增加（手機 4、平板 5、桌機 6），排滿整行 -->
            <ul class="grid grid-cols-4 gap-2 sm:grid-cols-5 sm:gap-3 lg:grid-cols-6">
                <li v-for="(model, index) in otherWorks" :key="model.id" class="min-w-0" :class="OVERFLOW_ITEM_CLASSES[index]">
                    <MyModelMiniCard :model="model" sizes="25vw sm:20vw lg:200px" />
                </li>
            </ul>
            <div v-if="moreCount > 0" class="mt-3 text-center">
                <NuxtLink :to="channelPath" class="inline-flex items-center gap-1 text-sm text-steel-200 underline decoration-dotted underline-offset-4 transition-colors hover:text-acent-300">
                    看全部 {{ totalWorks }} 件作品<UIcon name="i-heroicons-arrow-right" class="h-4 w-4" aria-hidden="true" />
                </NuxtLink>
            </div>
        </div>
    </section>
</template>

<script setup lang="ts">
import useCreatorAPI from '~/composables/api/useCreatorAPI'
import { getCreatorBioExcerpt, getCreatorWorks, type CreatorSummary } from '~/utils/creator'

// 作品頁的作者小卡：頻道基本資料＋簡介摘要＋社群連結＋其他作品；只給有頻道的作者用
const props = defineProps<{
    creator: CreatorSummary
    currentModelId: number //正在看的模型，不列進其他作品
}>()

// 最多取 6 件（桌機一列）；第 5、6 件只在放得下的寬度顯示
const OTHER_WORKS_LIMIT = 6
const OVERFLOW_ITEM_CLASSES: Record<number, string> = { 4: 'hidden sm:block', 5: 'hidden lg:block' }
const MOBILE_VISIBLE_COUNT = 4
const BIO_EXCERPT_LENGTH = 80

const channelPath = computed(() => `/creator/${props.creator.slug}`)

// 簡介與社群連結不在全站清單裡，單獨抓這個頻道（跟頻道頁共用同一個 key）；抓不到時只是不顯示
const { usePublicCreator } = useCreatorAPI()
const { data: detail } = usePublicCreator(props.creator.slug)
const bioExcerpt = computed(() => detail.value ? getCreatorBioExcerpt(detail.value.bio, BIO_EXCERPT_LENGTH) : '')

// 作品沿用全站公開模型清單
const { creators } = useCreators()
const { showcaseReadyModels } = useMyModel()
const allWorks = computed(() => getCreatorWorks(showcaseReadyModels.value, props.creator.id, creators.value))
const totalWorks = computed(() => allWorks.value.length)
const allOtherWorks = computed(() => allWorks.value.filter(model => model.id !== props.currentModelId))
const otherWorks = computed(() => allOtherWorks.value.slice(0, OTHER_WORKS_LIMIT))
// 其他作品沒列完時才顯示「看全部」：以畫面最少的手機版 4 件判斷，寬螢幕已全部列出時也顯示，不影響使用
const moreCount = computed(() => allOtherWorks.value.length - MOBILE_VISIBLE_COUNT)
</script>
