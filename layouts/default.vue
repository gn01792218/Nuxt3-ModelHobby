<template>
    <div class="min-h-screen">
        <MyHeader />
        <!-- 底部留白 pb-20 大於右下角置頂按鈕佔的高度，捲到最底時最後一列內容不會被按鈕擋住 -->
        <!-- 站長後台頁面：左側（手機在上方）加後台側邊欄，內距改由外層提供；只用一個 NuxtPage，進出後台不會重建頁面外層 -->
        <div :class="showAdminNav ? `${PAGE_PADDING} lg:flex lg:items-start lg:gap-8` : ''">
            <AdminSideNav v-if="showAdminNav" class="mb-4 lg:mb-0" />
            <NuxtPage :class="showAdminNav ? 'min-w-0 lg:flex-1' : PAGE_PADDING"/>
        </div>
        <SearchModal/>
        <ScrollToTop/>
    </div>
</template>

<script lang="ts" setup>

const PAGE_PADDING = 'p-4 pb-20 mt-12 sm:p-10 sm:pb-20 sm:mt-0'
const route = useRoute()
const { isOwner } = useOwner()
const showAdminNav = computed(() => isOwner.value && isOwnerOnlyPath(route.path))

//全站預設的標題、描述與分享預覽圖（後台「網站設定」）；各頁用 usePageSeo 覆蓋
const { siteSettings, siteImages } = useSiteSettings()
useSeoMeta({
    title: () => siteSettings.value.siteName,
    ogTitle: () => siteSettings.value.siteName,
    description: () => siteSettings.value.description,
    ogDescription: () => siteSettings.value.description,
    ogImage: () => siteImages.value.og || undefined,
})
</script>