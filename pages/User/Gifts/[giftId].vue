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
            <div class="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                <h1 class="text-xl font-bold text-steel-50">{{ gift.kit.title }}</h1>
                <form v-if="editingTitle" class="flex flex-wrap items-center gap-2" @submit.prevent="saveTitle">
                    <UInput v-model="titleDraft" :maxlength="KIT_GIFT_TITLE_MAX_LENGTH" placeholder="例如：紅色版" aria-label="作品名稱" autofocus size="sm" @keydown.esc="editingTitle = false" />
                    <UButton type="submit" size="sm" color="primary" label="儲存" :loading="titleSaving" />
                    <UButton size="sm" color="gray" variant="ghost" label="取消" :disabled="titleSaving" @click="editingTitle = false" />
                </form>
                <template v-else>
                    <span v-if="getKitGiftCopyLabel(gift)" class="rounded bg-main-700 px-2 py-0.5 text-sm font-bold text-white">{{ getKitGiftCopyLabel(gift) }}</span>
                    <UButton size="xs" color="gray" variant="soft" icon="i-heroicons-pencil-square" :label="gift.title ? '改作品名稱' : '幫這盒取名'" @click="startEditTitle" />
                </template>
            </div>
            <DigitalKitGiftBox
                v-if="!unboxed"
                :slug="gift.kit.slug"
                :title="gift.kit.title"
                :summary="gift.kit.summary"
                :message="gift.message"
                :difficulty="gift.kit.difficulty"
                :part-count="gift.kit.partCount"
                @opened="unbox"
            />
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
                >
                    <template #done>
                        <DigitalKitShopSuggest
                            variant="compact"
                            class="border-t border-white/10 pt-4"
                            title="想再組一盒？"
                            description="商店還有其他數位套件，付款後直接派發到你的帳號。"
                            :exclude="[gift.kit.slug]"
                            :limit="3"
                        />
                    </template>
                    <template #photo>
                        <DigitalKitShopSuggest
                            variant="compact"
                            tone="adaptive"
                            class="border-t border-steel-200 pt-4 dark:border-white/10"
                            title="想再組一盒？"
                            description="商店還有其他數位套件，付款後直接派發到你的帳號。"
                            :exclude="[gift.kit.slug]"
                            :limit="2"
                        />
                    </template>
                </LazyDigitalKitWorkshop>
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
import { KIT_GIFT_TITLE_MAX_LENGTH, createInitialKitProgress, getKitGiftCopyLabel, parseKitGiftTitle } from '~/utils/digitalKit'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 收禮者的數位套件工作台（限登入）：第一次進來先拆禮盒，之後直接進工作台；進度自動存到伺服器
const route = useRoute()
const { getMyGift, openGift, saveGiftProgress, setGiftShare, setGiftTitle } = useDigitalKitAPI()
const { sendToast } = useMyToast()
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
    // 工作台的程式（含 Three.js）跟禮物資料同時下載，不用等資料回來才開始抓；失敗時交給 Lazy 元件自己再載一次
    import('~/components/DigitalKit/Workshop.vue').catch(() => {})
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
//工作台每次都換成新的進度物件（不直接改裡面的值），不用深層監看
watch(progress, (value) => {
    if (loaded) autosave.schedule(value)
})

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

// 作品名稱：同一盒收到好幾份時用來區分（例如不同塗裝）
const editingTitle = ref(false)
const titleDraft = ref('')
const titleSaving = ref(false)
function startEditTitle() {
    titleDraft.value = gift.value?.title ?? ''
    editingTitle.value = true
}
async function saveTitle() {
    if (!giftId || !gift.value || titleSaving.value) return
    const parsed = parseKitGiftTitle(titleDraft.value)
    if (parsed.error !== undefined) return sendToast({ title: parsed.error, color: 'red', icon: 'i-heroicons-exclamation-triangle' })
    titleSaving.value = true
    const result = await setGiftTitle(giftId, parsed.data!)
    titleSaving.value = false
    if (!result) return
    gift.value.title = result.title
    editingTitle.value = false
}

usePageSeo(() => ({ title: gift.value?.kit.title ?? '我的禮物' }))
</script>
