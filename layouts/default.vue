<template>
    <div class="min-h-screen">
        <MyHeader />
        <!-- 底部留白 pb-20 大於右下角置頂按鈕佔的高度，捲到最底時最後一列內容不會被按鈕擋住 -->
        <NuxtPage class="p-4 pb-20 mt-12 sm:p-10 sm:pb-20 sm:mt-0"/>
        <SearchModal/>
        <ScrollToTop/>
    </div>
</template>

<script lang="ts" setup>
import { SITE_NAME } from '~/utils/seo'

//全站預設的標題、描述與分享預覽文字；各頁用 usePageSeo 覆蓋
const SITE_DESCRIPTION = '模型山積越來越多?!同樣的模型不小心買了幾百個?!作品沒有展示的空間?!喜愛動手的膠佬們有福啦!這個網站可以幫助你控管你的模型庫存、購買資訊等等!還在等什麼，快點加入或看看其他作者的作品吧!'
useSeoMeta({
    title: SITE_NAME,
    ogTitle: SITE_NAME,
    description: SITE_DESCRIPTION,
    ogDescription: SITE_DESCRIPTION,
})
</script>