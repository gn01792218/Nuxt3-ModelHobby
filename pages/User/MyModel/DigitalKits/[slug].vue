<template>
    <main class="mx-auto max-w-6xl">
        <NuxtLink to="/User/MyModel/DigitalKits" class="mb-3 inline-flex items-center gap-1 text-sm text-steel-300 hover:text-steel-50">
            <UIcon name="i-heroicons-chevron-left" class="h-4 w-4" aria-hidden="true" />數位套件
        </NuxtLink>
        <p v-if="!kit" class="py-16 text-center text-steel-300" role="status">{{ loadFailed ? '找不到這盒套件' : '讀取中…' }}</p>
        <template v-else>
            <div class="mb-3 flex flex-wrap items-center gap-3">
                <h1 class="text-xl font-bold text-steel-50">{{ kit.title }}</h1>
                <span class="rounded bg-ochre-400 px-2 py-0.5 text-xs font-bold text-earth-950">試玩模式：進度不會儲存</span>
            </div>
            <ClientOnly>
                <LazyDigitalKitWorkshop v-model="progress" :kit="kit" />
                <template #fallback>
                    <p class="py-16 text-center text-steel-300" role="status">工作台準備中…</p>
                </template>
            </ClientOnly>
        </template>
    </main>
</template>

<script setup lang="ts">
import useDigitalKitAPI from '~/composables/api/useDigitalKitAPI'
import type { DigitalKit, KitProgress } from '~/types/digitalKit'
import { createInitialKitProgress } from '~/utils/digitalKit'

// 站長試玩數位套件：跟收禮者同一個工作台，進度只留在畫面上
const route = useRoute()
const { getAdminKit } = useDigitalKitAPI()
const kit = ref<DigitalKit | null>(null)
const loadFailed = ref(false)
const progress = ref<KitProgress>(createInitialKitProgress())
onMounted(async () => {
    const slug = typeof route.params.slug === 'string' ? route.params.slug : ''
    kit.value = slug ? await getAdminKit(slug) : null
    loadFailed.value = !kit.value
})

usePageSeo(() => ({ title: kit.value ? `試玩 ${kit.value.title}` : '數位套件試玩' }))
</script>
