<template>
    <!-- id 給商品頁「看這件商品的完成作品」與頁面上方的塗裝跳轉用網址錨點（#finish-完成資訊id）；scroll-mt 避開固定的頁首 -->
    <section
        :id="`finish-${finishInfo.id}`"
        class="scroll-mt-28 rounded-2xl bg-steel-900/60 p-3 ring-1 ring-steel-500/30 sm:p-5"
        :aria-labelledby="`finish-title-${finishInfo.id}`"
    >
        <div class="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 :id="`finish-title-${finishInfo.id}`" class="flex items-center gap-2 text-lg font-bold text-steel-50">
                <span class="rounded-full bg-olive-700 px-2.5 py-0.5 text-xs text-olive-50">塗裝{{ index + 1 }}</span>
                <span v-if="finishInfo.title?.trim()">{{ finishInfo.title }}</span>
            </h2>
            <p v-if="finishInfo.finished_date" class="ml-auto text-xs text-steel-300">
                完成於 {{ formateDateYYYYMM(finishInfo.finished_date, '-') }}
            </p>
        </div>

        <!-- 上下排：描述置中並限制行寬（過長收合），照片在下方撐滿卡片寬度 -->
        <ExpandableContent v-if="hasDescription" class="mx-auto mb-4 max-w-[40em]" :collapsed-rem="14">
            <RichTextViewer :content="finishInfo.description" class="text-left leading-relaxed text-steel-200" />
        </ExpandableContent>
        <div class="min-w-0">
            <SwiperThumbs :slider-items="finishInfo.gallery" />
        </div>
    </section>
</template>

<script setup lang="ts">
import type { ModelFinishInfo } from '~/types/finishInfo'

// 展示頁的單一塗裝卡片：標題列（塗裝序號、標題、完成日期）＋描述＋照片，上下排列；沒有描述時只顯示照片
const props = defineProps<{
    finishInfo: Pick<ModelFinishInfo, 'id' | 'title' | 'description' | 'gallery' | 'finished_date'>
    index: number
}>()

const { formateDateYYYYMM } = useDate()
const hasDescription = computed(() => !isBlankRichText(props.finishInfo.description))
</script>
