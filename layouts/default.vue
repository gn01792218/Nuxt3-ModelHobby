<template>
    <div class="min-h-screen">
        <MyHeader />
        <!-- 底部留白 pb-20 大於右下角置頂按鈕佔的高度，捲到最底時最後一列內容不會被按鈕擋住 -->
        <!-- 站長後台頁面：左側（手機在上方）加後台側邊欄，內距改由外層提供；只用一個 NuxtPage，進出後台不會重建頁面外層 -->
        <div :class="showAdminNav ? `${PAGE_PADDING} md:flex md:items-start md:gap-8` : ''">
            <AdminSideNav v-if="showAdminNav" class="mb-4 md:mb-0" />
            <NuxtPage :class="showAdminNav ? 'min-w-0 md:flex-1' : PAGE_PADDING"/>
        </div>
        <SearchModal/>
        <ScrollToTop/>
    </div>
</template>

<script lang="ts" setup>
import { SITE_NAME } from '~/utils/seo'

const PAGE_PADDING = 'p-4 pb-20 mt-12 sm:p-10 sm:pb-20 sm:mt-0'
const route = useRoute()
const { isOwner } = useOwner()
const showAdminNav = computed(() => isOwner.value && isOwnerOnlyPath(route.path))

//全站預設的標題、描述與分享預覽文字；各頁用 usePageSeo 覆蓋
const SITE_DESCRIPTION = '模型山積越來越多?!同樣的模型不小心買了幾百個?!作品沒有展示的空間?!喜愛動手的膠佬們有福啦!這個網站可以幫助你控管你的模型庫存、購買資訊等等!還在等什麼，快點加入或看看其他作者的作品吧!'
useSeoMeta({
    title: SITE_NAME,
    ogTitle: SITE_NAME,
    description: SITE_DESCRIPTION,
    ogDescription: SITE_DESCRIPTION,
})
</script>