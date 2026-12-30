<template>
    <!-- 頭像選單：會員頁面＋登出；站長功能在旁邊的後台選單（AdminMenu.vue） -->
    <MyHeaderDropdownMenu label="會員選單" panel-id="user-menu-panel" :active="isMemberActive" button-class="p-1 sm:pr-2.5">
        <template #button>
            <span class="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-acent-600 to-acent-800 text-sm font-bold text-main-50"
                aria-hidden="true">{{ initial }}</span>
            <TruncateText :text="displayName" :touch-lines="1" class="hidden max-w-[8rem] font-medium sm:block" />
        </template>
        <template #default="{ close }">
            <div class="px-3 pb-2 pt-1.5">
                <p class="text-xs text-main-200">歡迎回來</p>
                <TruncateText :text="displayName" :touch-lines="1" class="font-medium" />
            </div>
            <div class="my-1 h-px bg-main-50/10" />
            <ul>
                <li v-for="link in memberLinks" :key="link.to">
                    <MyHeaderMenuLink :item="link" :active="isActive(link.to)" @click="close" />
                </li>
            </ul>
            <div class="my-1 h-px bg-main-50/10" />
            <button type="button"
                class="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors duration-150 hover:bg-main-50/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300 motion-reduce:transition-none"
                @click="close(); logout()">
                <UIcon name="i-heroicons-arrow-right-on-rectangle" class="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>登出</span>
            </button>
        </template>
    </MyHeaderDropdownMenu>
</template>

<script setup lang="ts">
const { user } = useUser()
const { logout } = useAuth()
const { memberLinks, isActive, isMemberActive } = useSiteNav()

const { displayName, loadProfile, resetIfUserChanged } = useMyProfile()
//名稱優先顯示會員自己設定的暱稱，背景讀取，失敗就顯示登入帳號的名稱
watch(() => user.value?.id, () => {
    resetIfUserChanged()
    if (import.meta.client) loadProfile({ silent: true })
}, { immediate: true })
const initial = computed(() => Array.from(displayName.value.trim())[0]?.toUpperCase() || '會')
</script>
