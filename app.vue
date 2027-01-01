<template>
    <!-- 換頁時頂端的載入條：顏色用 Nuxt UI 主色（main）的 CSS 變數 -->
    <NuxtLoadingIndicator color="rgb(var(--color-primary-DEFAULT))" :height="3" />
    <NuxtLayout>
        <NuxtPage />
    </NuxtLayout>
    <Loading />
    <UNotifications />
    <RouteGardModal/>
</template>

<script setup lang="ts">
import { toAbsoluteUrl } from '~/utils/seo'
import { needsModelListOnServer } from '~/utils/modelListRoute'

//canonical 與分享網址一律用不帶查詢字串的正式網址：篩選參數（?brand=...）不同的網址視為同一頁，避免搜尋引擎判成重複內容
const route = useRoute()
const { siteUrl } = useRuntimeConfig().public
const canonicalUrl = computed(() => toAbsoluteUrl(siteUrl, route.path))
//網站設定（後台「網站設定」）：全站第一個抓，之後各元件沿用；分頁圖示沒設定時用 /favicon.ico
const { siteSettings, siteImages } = useSiteSettings()
const faviconLinks = computed(() => siteImages.value.favicon
    ? [
        { key: 'favicon', rel: 'icon', type: 'image/png', href: siteImages.value.favicon },
        { key: 'apple-touch-icon', rel: 'apple-touch-icon', href: siteImages.value.favicon },
    ]
    : [{ key: 'favicon', rel: 'icon', href: '/favicon.ico' }])
useHead({ link: computed(() => [{ rel: 'canonical', href: canonicalUrl.value }, ...faviconLinks.value]) })
useSeoMeta({
    ogUrl: canonicalUrl,
    ogSiteName: () => siteSettings.value.siteName,
    ogType: 'website',
    ogLocale: 'zh_TW',
    twitterCard: 'summary_large_image',
})

const { fetchALlModels, loadOwnerModels, loadPublicModels, ensureModelList } = useFetchMyModels()
const { user } = useUser()
const { isOwner, ensureOwnerStatus } = useOwner()

//全站公開模型清單只在畫面要用它渲染的頁面 SSR 載入（首頁、作品展示、創作者頁，見 utils/modelListRoute.ts）；
//其他頁面不抓，要用的元件（頁首搜尋、商品頁收藏按鈕、我的收藏）在瀏覽器端需要時才呼叫 ensureModelList；
//站長在瀏覽器端一律載完整版（後台頁面要用）
if (needsModelListOnServer(route.path) || (import.meta.client && isOwner.value)) fetchALlModels()
//瀏覽器端換頁到需要清單的頁面時補抓（已載入就不重抓）
watch(() => route.path, (path) => {
    if (needsModelListOnServer(path)) ensureModelList()
})

//登入/登出後使用者狀態可能比換頁晚更新，換帳號時重新確認站長身分；之後才變成站長（例如剛登入）就在瀏覽器端改載完整模型資料
//（開頁時已是站長的情況由 fetchALlModels 處理）；站長登出或換成非站長帳號時改回公開版，不讓進價等資料留在瀏覽器
watch(() => user.value?.id, () => ensureOwnerStatus())
watch(isOwner, (owner) => {
    if (!import.meta.client) return
    if (owner) loadOwnerModels()
    else loadPublicModels()
})
</script>
