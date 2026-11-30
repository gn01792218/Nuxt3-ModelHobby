<template>
    <NuxtLayout>
        <NuxtPage />
    </NuxtLayout>
    <Loading />
    <UNotifications />
    <RouteGardModal/>
</template>

<script setup lang="ts">
const { fetchALlModels, loadOwnerModels } = useFetchMyModels()
const { user } = useUser()
const { isOwner, ensureOwnerStatus } = useOwner()

fetchALlModels()

//登入/登出後使用者狀態可能比換頁晚更新，換帳號時重新確認站長身分；之後才變成站長（例如剛登入）就在瀏覽器端改載完整模型資料
//（開頁時已是站長的情況由 fetchALlModels 處理）
watch(() => user.value?.id, () => ensureOwnerStatus())
watch(isOwner, (owner) => {
    if (owner && import.meta.client) loadOwnerModels()
})
</script>
