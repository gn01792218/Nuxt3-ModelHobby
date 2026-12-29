<template>
    <PanelCard tag="article" class="space-y-4 sm:p-6">
        <div class="flex flex-wrap items-start gap-3">
            <div class="min-w-0 flex-1">
                <h3 class="break-words text-lg font-bold text-white">{{ label }}</h3>
                <p class="mt-1 text-sm text-steel-300">
                    {{ finishInfo.finished_date ? `完成於 ${formatDateYYYYMMDD(finishInfo.finished_date)}` : '未填完成日期' }}<template v-if="author">・創作者 {{ author.name }}{{ author.creator ? '' : '（無頻道）' }}</template><template v-if="linkedPurchaseIds.length">・對應購買紀錄 {{ linkedPurchaseIds.map(id => `#${id}`).join('、') }}</template>
                </p>
            </div>
            <div class="flex shrink-0 gap-2">
                <UButton size="sm" label="修改" color="white" icon="i-heroicons-pencil-square" :aria-label="`修改${label}`" @click="emit('edit')" />
                <UButton size="sm" label="刪除" color="red" icon="i-heroicons-trash" :aria-label="`刪除${label}`" @click="emit('delete')" />
            </div>
        </div>
        <ExpandableContent v-if="!isBlankRichText(finishInfo.description)" class="max-w-[40em]" :collapsed-rem="10">
            <RichTextViewer :content="finishInfo.description" class="leading-relaxed text-steel-200" />
        </ExpandableContent>
        <ModelDetialFinishInfoImageGrid title="完成圖片" :images="finishInfo.gallery ?? []" />
        <ModelDetialFinishInfoImageGrid title="製作圖片" :images="finishInfo.process_imgs ?? []" />
        <div v-if="finishInfo.videos?.length">
            <h4 class="mb-2 text-sm font-medium text-steel-200">影片（{{ finishInfo.videos.length }}）</h4>
            <ModelDetialVideoGrid :videos="finishInfo.videos" :title="`${label}影片`" />
        </div>
    </PanelCard>
</template>

<script setup lang="ts">
import type { ModelFinishInfo } from '~/types/finishInfo'
import type { PurchaseInfo } from '~/types/purchaseInfo'
import { getFinishInfoPurchaseInfoIds } from '~/utils/finishInfo'

// 模型詳細頁的單筆完成資訊卡片：只負責顯示與發出操作事件
const props = defineProps<{
    finishInfo: ModelFinishInfo
    label: string //顯示名稱，用 getFinishInfoLabel 取得
    purchaseInfos: PurchaseInfo[]
}>()
const emit = defineEmits<{ edit: [], delete: [] }>()

const { formatDateYYYYMMDD } = useDate()
const { finishInfoAuthor } = useCreators()
const author = computed(() => finishInfoAuthor(props.finishInfo))
const linkedPurchaseIds = computed(() => getFinishInfoPurchaseInfoIds(props.purchaseInfos, props.finishInfo.id))
</script>
