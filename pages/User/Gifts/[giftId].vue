<template>
    <main class="mx-auto max-w-6xl">
        <NuxtLink to="/User/Gifts" class="mb-3 inline-flex items-center gap-1 text-sm text-steel-300 hover:text-steel-50">
            <UIcon name="i-heroicons-chevron-left" class="h-4 w-4" aria-hidden="true" />我的禮物
        </NuxtLink>

        <div v-if="!gift" class="py-16 text-center text-steel-300" role="status">
            <template v-if="loadFailed">
                <p class="mb-4">找不到這份禮物，可能已被收回。</p>
                <UButton to="/User/Gifts" color="primary" label="回我的禮物" />
            </template>
            <template v-else>載入中…</template>
        </div>
        <template v-else>
            <h1 class="mb-3 text-xl font-bold text-steel-50">{{ gift.kit.title }}</h1>
            <DigitalKitGiftBox v-if="!unboxed" :title="gift.kit.title" :summary="gift.kit.summary" :message="gift.message" @opened="unbox" />
            <ClientOnly v-else>
                <LazyDigitalKitWorkshop
                    v-model="progress"
                    :kit="gift.kitDefinition"
                    :save-status="autosave.status.value"
                    :stopped-text="autosave.stoppedText.value"
                    shareable
                    :share-token="shareToken"
                    :share-busy="shareBusy"
                    @share="toggleShare"
                />
                <template #fallback>
                    <p class="py-16 text-center text-steel-300" role="status">工作台準備中…</p>
                </template>
            </ClientOnly>
        </template>
    </main>
</template>

<script setup lang="ts">
import useDigitalKitAPI from '~/composables/api/useDigitalKitAPI'
import type { KitProgress, MyKitGiftDetail } from '~/types/digitalKit'
import { createInitialKitProgress } from '~/utils/digitalKit'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 收禮者的數位套件工作台（限登入）：第一次進來先拆禮盒，之後直接進工作台；進度自動存到伺服器
const route = useRoute()
const { getMyGift, openGift, saveGiftProgress, setGiftShare } = useDigitalKitAPI()
const { loadGiftNotice } = useGiftNotice()

const gift = ref<MyKitGiftDetail | null>(null)
const loadFailed = ref(false)
const progress = ref<KitProgress>(createInitialKitProgress())
const unboxed = ref(false)
const shareToken = ref<string | null>(null)
const shareBusy = ref(false)

const giftId = parsePositiveInt(route.params.giftId)
const autosave = useKitAutosave(
    (value: KitProgress) => giftId ? saveGiftProgress(giftId, value) : Promise.resolve({ failedStatus: 404 }),
    (result) => { shareToken.value = result.shareToken },
)

//載入完成後才開始自動儲存，避免把預設進度存回去
let loaded = false
onMounted(async () => {
    const result = giftId ? await getMyGift(giftId) : null
    if (!result) {
        loadFailed.value = true
        return
    }
    gift.value = result
    shareToken.value = result.shareToken
    //拆過禮盒（或做過）的直接進工作台，還沒拆的先看拆禮盒畫面
    unboxed.value = !!result.progress || !!result.openedAt
    if (result.progress) progress.value = result.progress
    await nextTick()
    loaded = true
})
watch(progress, (value) => {
    if (loaded) autosave.schedule(value)
}, { deep: true })

// 收禮者真的拆開禮盒才記拆封時間，頭像紅點跟著更新
async function unbox() {
    unboxed.value = true
    if (giftId && !gift.value?.openedAt && await openGift(giftId)) loadGiftNotice()
}

async function toggleShare(enabled: boolean) {
    if (!giftId || shareBusy.value) return
    shareBusy.value = true
    //先把最新進度存好，伺服器才會認得「已完成」
    await autosave.flush()
    const result = await setGiftShare(giftId, enabled)
    shareBusy.value = false
    if (result) shareToken.value = result.shareToken
}

usePageSeo(() => ({ title: gift.value?.kit.title ?? '我的禮物' }))
</script>
