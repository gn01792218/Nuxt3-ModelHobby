<template>
    <!-- 支援系統分享的觸控裝置直接叫出分享面板；其他裝置顯示選單：複製、LINE、Facebook、Threads -->
    <button v-if="canNativeShare" type="button" :class="buttonClass" :aria-label="label ? undefined : '分享'" @click="nativeShare">
        <UIcon name="i-heroicons-share" class="shrink-0" :class="label ? 'h-5 w-5' : 'h-6 w-6'" aria-hidden="true" /><span v-if="label">{{ label }}</span>
    </button>
    <UDropdown v-else :items="menuItems" :popper="{ placement: 'bottom-end' }">
        <button type="button" :class="buttonClass" :aria-label="label ? undefined : '分享'">
            <UIcon name="i-heroicons-share" class="shrink-0" :class="label ? 'h-5 w-5' : 'h-6 w-6'" aria-hidden="true" /><span v-if="label">{{ label }}</span>
        </button>
    </UDropdown>
</template>

<script setup lang="ts">
import { toAbsoluteUrl, toPageTitle } from '~/utils/seo'
import { buildPlatformShareUrl, buildShareMessage, buildShareUrl, GENERIC_SHARE_TAG, SHARE_PLATFORMS } from '~/utils/share'

const props = defineProps<{
    name: string //商品或作品名稱，分享文字會接上網站名稱
    label?: string //有值時顯示成帶文字的按鈕（例如「分享給朋友一起領」），沒有時只有圖示
}>()

const buttonClass = computed(() => props.label
    ? 'inline-flex items-center gap-1.5 rounded-md bg-steel-700 px-3 py-2 text-sm font-medium text-steel-50 transition-colors hover:bg-steel-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-main-400'
    : 'flex items-center rounded-md text-steel-300 transition-colors hover:text-steel-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-main-400')

const route = useRoute()
const { siteUrl } = useRuntimeConfig().public
const { siteSettings } = useSiteSettings()
const { copyText } = useCopyText()

const shareText = computed(() => toPageTitle(props.name, siteSettings.value.siteName))
// 分享網址不帶目前的查詢字串，只加來源標記
function getShareUrl(tag: string) {
    return buildShareUrl(toAbsoluteUrl(siteUrl || window.location.origin, route.path), tag)
}

// 系統分享面板只給觸控裝置（手機、平板）用：桌機的 Chrome／Edge／Safari 也支援，但系統視窗沒有 LINE、Threads 與複製，桌機一律顯示選單
// 只在瀏覽器端判斷，SSR 先輸出選單版本
const canNativeShare = ref(false)
onMounted(() => { canNativeShare.value = typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches })

const { sendToast } = useMyToast()
async function nativeShare() {
    try {
        // 只傳內文與網址：標題與內文同時給時，部分 App（例如郵件）會把名稱顯示兩次
        await navigator.share({ text: shareText.value, url: getShareUrl(GENERIC_SHARE_TAG) })
    }
    catch (error) {
        // 使用者關掉分享面板不用提示；其他失敗改用選單（分享失敗後已不在點擊當下，部分瀏覽器不允許直接複製）
        if ((error as DOMException)?.name === 'AbortError') return
        canNativeShare.value = false
        sendToast({ title: '無法開啟分享面板', description: '請再按一次分享按鈕，選擇分享方式', color: 'ochre', icon: 'i-heroicons-exclamation-triangle' })
    }
}

const menuItems = computed(() => [
    [{
        label: '複製名稱與連結',
        icon: 'i-heroicons-link',
        click: () => copyText(buildShareMessage(shareText.value, getShareUrl(GENERIC_SHARE_TAG)), '可以貼給朋友'),
    }],
    SHARE_PLATFORMS.map(platform => ({
        label: `分享到 ${platform.label}`,
        icon: platform.icon,
        click: () => window.open(buildPlatformShareUrl(platform.value, getShareUrl(platform.value), shareText.value), '_blank', 'noopener,noreferrer'),
    })),
])
</script>
