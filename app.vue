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
const { fetchALlModels, loadOwnerModels, loadPublicModels } = useFetchMyModels()
const { user } = useUser()
const { isOwner, ensureOwnerStatus } = useOwner()

//全部模型列表約 500KB、查詢較慢：商店頁渲染不需要它（只有收藏按鈕會用），直接進商店頁時改在瀏覽器端載入，不擋 SSR
fetchALlModels({ server: !useRoute().path.startsWith('/shop') })

//登入/登出後使用者狀態可能比換頁晚更新，換帳號時重新確認站長身分；之後才變成站長（例如剛登入）就在瀏覽器端改載完整模型資料
//（開頁時已是站長的情況由 fetchALlModels 處理）；站長登出或換成非站長帳號時改回公開版，不讓進價等資料留在瀏覽器
watch(() => user.value?.id, () => ensureOwnerStatus())
watch(isOwner, (owner) => {
    if (!import.meta.client) return
    if (owner) loadOwnerModels()
    else loadPublicModels()
})
</script>
