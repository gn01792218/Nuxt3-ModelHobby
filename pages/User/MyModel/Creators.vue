<template>
    <main class="space-y-6">
        <section>
            <SectionTitle title="頻道設定" icon="i-heroicons-paint-brush" />
            <ul class="mb-4 list-disc space-y-1 pl-5 text-sm text-steel-300">
                <li>創作者頻道會出現在前台「創作者」頁，作品卡片與展示頁的創作者名稱會連到頻道頁。</li>
                <li>完成資訊的創作者在模型詳細頁編輯；沒有指定創作者的作品會歸到排在最前面的預設頻道。</li>
                <li>目前只開放站長設置的一個頻道。</li>
            </ul>
        </section>

        <div v-if="creators.length" class="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <PanelCard v-for="creator in creators" :key="creator.id" class="overflow-hidden !p-0">
                <CreatorBanner :banner-url="creator.bannerUrl" sizes="100vw lg:600px" />
                <div class="p-4">
                    <div class="flex flex-wrap items-end gap-3">
                        <CreatorAvatar class="-mt-10" :creator="creator" size-class="h-16 w-16 text-2xl" sizes="64px" />
                        <div class="min-w-0 flex-1 pb-1">
                            <h3 class="flex flex-wrap items-center gap-2 font-bold text-steel-50">
                                {{ creator.name }}
                                <UBadge v-if="creator.id === defaultCreator?.id" label="預設頻道" color="primary" variant="subtle" size="xs" />
                            </h3>
                            <p class="text-xs text-steel-300">{{ workCount(creator.id) }} 件展示中的作品</p>
                        </div>
                        <div class="flex gap-2">
                            <UButton :to="`/creator/${creator.slug}`" target="_blank" icon="i-heroicons-arrow-top-right-on-square" label="查看頻道" size="sm" color="gray" variant="ghost" />
                            <UButton icon="i-heroicons-pencil-square" label="編輯" size="sm" color="primary" variant="outline" @click="editingSlug = creator.slug" />
                        </div>
                    </div>
                    <dl class="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <InfoItem label="頻道網址" :value="`/creator/${creator.slug}`" />
                    </dl>
                </div>
            </PanelCard>
        </div>
        <p v-else-if="creatorsLoaded" class="text-sm text-steel-300">找不到任何頻道，請確認資料庫已執行 prisma/sql/creators.sql。</p>

        <CreatorEditModal v-if="editingSlug" v-model="editOpen" :slug="editingSlug" />
    </main>
</template>

<script setup lang="ts">
import { isCreatorModel } from '~/utils/creator'

usePageSeo(() => ({ title: '頻道設定' }))

const { creators, defaultCreator, creatorsLoaded } = useCreators()
const { showcaseReadyModels } = useMyModel()

function workCount(creatorId: number) {
    return showcaseReadyModels.value.filter(model => isCreatorModel(model, creatorId, creators.value)).length
}

// 編輯中的頻道：關閉彈窗後清掉，下次打開重新讀最新資料
const editingSlug = ref<string | null>(null)
const editOpen = computed({
    get: () => !!editingSlug.value,
    set: (open: boolean) => { if (!open) editingSlug.value = null },
})
</script>
