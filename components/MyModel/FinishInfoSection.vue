<template>
    <!-- id 給商品頁「看這件商品的完成作品」與頁面上方的塗裝跳轉用網址錨點（#finish-完成資訊id）；scroll-mt 避開固定的頁首 -->
    <section
        :id="`finish-${finishInfo.id}`"
        class="scroll-mt-28 rounded-2xl bg-steel-900/60 p-3 ring-1 ring-steel-500/30 sm:p-5"
        :aria-labelledby="hasTitle ? `finish-title-${finishInfo.id}` : undefined"
    >
        <div v-if="hasTitle || finishInfo.finished_date || author" class="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 v-if="hasTitle" :id="`finish-title-${finishInfo.id}`" class="text-lg font-bold text-steel-50">
                {{ finishInfo.title }}
            </h2>
            <AuthorLinks v-if="author" class="text-xs text-steel-300" :authors="[author]" />
            <p v-if="finishInfo.finished_date" class="ml-auto text-xs text-steel-300">
                完成於 {{ formateDateYYYYMM(finishInfo.finished_date, '-') }}
            </p>
        </div>

        <!-- 上下排：描述置中並限制行寬（過長收合），照片在下方撐滿卡片寬度 -->
        <ExpandableContent v-if="hasDescription" class="mx-auto mb-4 w-fit max-w-[40em]" :collapsed-rem="14">
            <RichTextViewer :content="finishInfo.description" class="text-left leading-relaxed text-steel-200" />
        </ExpandableContent>
        <div class="min-w-0">
            <SwiperThumbs :slider-items="finishInfo.gallery" :videos="finishInfo.videos" :video-title="`${finishInfo.title?.trim() || '完成作品'}影片`" />
        </div>
    </section>
</template>

<script setup lang="ts">
import type { ModelFinishInfo } from '~/types/finishInfo'
import type { ResolvedAuthor } from '~/utils/creator'

// 展示頁的單一塗裝卡片：標題列（標題、作者、完成日期）＋描述＋照片與影片，上下排列；沒有描述時只顯示照片
// author 有值才顯示作者（模型的作者不只一位時由展示頁傳入）
const props = defineProps<{
    finishInfo: Pick<ModelFinishInfo, 'id' | 'title' | 'description' | 'gallery' | 'videos' | 'finished_date'>
    author?: ResolvedAuthor | null
}>()

const { formateDateYYYYMM } = useDate()
const hasTitle = computed(() => !!props.finishInfo.title?.trim())
const hasDescription = computed(() => !isBlankRichText(props.finishInfo.description))
</script>
