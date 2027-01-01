<template>
    <main class="mx-auto max-w-4xl">
        <div v-if="!showcase" class="py-16 text-center text-steel-300" role="status">
            <template v-if="loadFailed">
                <p class="mb-4">找不到這件作品，可能已關閉公開展示。</p>
                <UButton to="/" color="primary" label="回首頁" />
            </template>
            <template v-else>載入中…</template>
        </div>
        <template v-else>
            <header class="mb-4">
                <p class="text-sm text-ochre-300">數位組裝模型作品</p>
                <h1 class="text-2xl font-bold text-steel-50">{{ showcase.kitDefinition.title }}</h1>
                <p class="mt-1 text-sm text-steel-300">
                    <template v-if="showcase.builderName">{{ showcase.builderName }} 組裝・</template>
                    {{ showcase.kitDefinition.parts.length }} 個零件・{{ showcase.progress.decals.length }} 張水貼
                    <template v-if="showcase.completedAt">・{{ formatMemberDate(showcase.completedAt) }} 完成</template>
                </p>
            </header>
            <ClientOnly>
                <LazyDigitalKitViewer :kit="showcase.kitDefinition" :progress="showcase.progress" />
                <template #fallback>
                    <p class="py-16 text-center text-steel-300" role="status">3D 畫面準備中…</p>
                </template>
            </ClientOnly>
            <p class="mt-4 text-sm text-steel-300">拖曳可以旋轉，雙指或滾輪可以縮放。</p>
            <UButton class="mt-4" to="/shop" color="primary" icon="i-heroicons-shopping-bag" label="逛逛實體模型" />
        </template>
    </main>
</template>

<script setup lang="ts">
import useDigitalKitAPI from '~/composables/api/useDigitalKitAPI'
import type { KitShowcase } from '~/types/digitalKit'
import { formatMemberDate } from '~/utils/member'

// 公開的作品展示頁：收禮者開啟後產生的不公開連結（網址代碼無法猜測），不給搜尋引擎收錄；3D 畫面只能在瀏覽器畫，資料在瀏覽器端讀
const route = useRoute()
const { getShowcase } = useDigitalKitAPI()
const showcase = ref<KitShowcase | null>(null)
const loadFailed = ref(false)
onMounted(async () => {
    // 3D 畫面的程式（含 Three.js）跟作品資料同時下載；失敗時交給 Lazy 元件自己再載一次
    import('~/components/DigitalKit/Viewer.vue').catch(() => {})
    const token = typeof route.params.token === 'string' ? route.params.token : ''
    showcase.value = token ? await getShowcase(token) : null
    loadFailed.value = !showcase.value
})

usePageSeo(() => ({ title: showcase.value ? `${showcase.value.kitDefinition.title} 作品展示` : '作品展示' }))
useSeoMeta({ robots: 'noindex, nofollow' })
</script>
