<template>
    <PanelCard class="sm:p-6">
        <div class="grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <div class="relative aspect-[4/3] self-start overflow-hidden rounded-xl bg-steel-950">
                <!-- 這裡顯示的是可修改的封面，不用完成照代替 -->
                <ModelCoverImage class="!object-contain" :model="currentModel" :finish-fallback="false" sizes="100vw md:40vw xl:560px" loading="eager" />
            </div>
            <div class="min-w-0 space-y-5">
                <div class="flex items-start gap-3">
                    <div class="min-w-0 flex-1">
                        <h1 class="break-words text-2xl font-bold text-white sm:text-3xl">{{ currentModel.name_zh }}</h1>
                        <p v-if="currentModel.name_en" class="mt-1 break-words text-steel-200">{{ currentModel.name_en }}</p>
                        <p v-if="currentModel.display_name" class="mt-1 break-words text-sm text-steel-300">展示名稱：{{ currentModel.display_name }}</p>
                    </div>
                    <UButton label="修改" icon="i-heroicons-pencil-square" color="primary" class="shrink-0" aria-label="修改基本資料" @click="showBaseEdit = true" />
                </div>
                <dl class="grid grid-cols-2 gap-4 lg:grid-cols-3">
                    <InfoItem label="品牌" :value="currentModel.brand" />
                    <InfoItem label="產品編號" :value="currentModel.article_number" />
                    <InfoItem label="類型" :value="currentModel.type" />
                    <InfoItem label="比例" :value="currentModel.scale" />
                    <InfoItem label="題材" :value="currentModel.theme" />
                    <InfoItem label="展示頁瀏覽">
                        <ViewCountBadge kind="model" :id="currentModel.id" class="text-steel-50" />
                    </InfoItem>
                    <InfoItem label="尺寸（長 × 寬 × 高）">
                        <span class="flex flex-wrap items-center gap-x-2">
                            {{ sizeText }}
                            <button type="button" class="rounded text-acent-300 underline underline-offset-2 hover:text-acent-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300" @click="showSizeEdit = true">{{ currentModel.size ? '修改尺寸' : '填寫尺寸' }}</button>
                        </span>
                    </InfoItem>
                </dl>
                <div class="space-y-4 border-t border-steel-500/30 pt-4">
                    <div v-if="statusAmounts.length" class="flex flex-wrap gap-2">
                        <ModelStatusBadge v-for="item in statusAmounts" :key="item.status" :status="item.status" :amount="item.amount" />
                    </div>
                    <dl class="grid grid-cols-2 gap-4 lg:grid-cols-3">
                        <InfoItem label="總花費（不含已賣出，含追加金額）">
                            <span class="text-lg font-bold">NT$ {{ getTotalCost([currentModel]).toLocaleString('en-US') }}</span>
                        </InfoItem>
                        <InfoItem label="已賣出毛利">
                            <span v-if="soldProfit !== null" class="text-lg font-bold" :class="profitClass(soldProfit)">{{ profitText(soldProfit) }}</span>
                            <span v-else>–</span>
                        </InfoItem>
                    </dl>
                </div>
            </div>
        </div>
        <div v-if="currentModel.videos?.length" class="mt-6 border-t border-steel-500/30 pt-4">
            <h2 class="mb-3 text-sm font-bold text-steel-100">影片</h2>
            <ModelDetialVideoGrid :videos="currentModel.videos" :title="`${currentModel.name_zh}影片`" />
        </div>
    </PanelCard>
    <ModelDetialBaseInfoModal v-model="showBaseEdit" :current-model="currentModel" />
    <ModelDetialSizeModal v-model="showSizeEdit" :current-model="currentModel" />
</template>

<script setup lang="ts">
import type { Model } from '~/types/model'
import { getStatusAmounts } from '~/utils/modelStatus'

// 模型詳細頁最上方的總覽：封面、名稱、規格、尺寸、各狀態件數與金額、影片
const props = defineProps<{ currentModel: Model }>()

const { getTotalCost } = useModelStatistics()
const { getModelSoldProfit, profitText, profitClass } = useProfit()

const showBaseEdit = ref(false)
const showSizeEdit = ref(false)

const statusAmounts = computed(() => getStatusAmounts(props.currentModel))
const soldProfit = computed(() => getModelSoldProfit(props.currentModel))
const sizeText = computed(() => {
    const size = props.currentModel.size
    if (!size) return '未填'
    return `${[size.length, size.width, size.height].map(value => value || '?').join(' × ')} ${size.unit}`
})
</script>
