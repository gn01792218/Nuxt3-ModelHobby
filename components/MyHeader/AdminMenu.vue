<template>
    <!-- 頁首「後台」選單：只有站長看得到，分組列出站長後台頁面；手機只顯示圖示，面板改成貼齊螢幕左右（按鈕左側空間不夠放 w-60 的面板） -->
    <MyHeaderDropdownMenu v-if="ownerNavGroups.length" label="後台選單" panel-id="admin-menu-panel" :active="isOwnerActive"
        button-class="h-10 justify-center px-2.5"
        panel-class="fixed inset-x-4 top-[calc(var(--header-height,108px)+0.5rem)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-60">
        <template #button>
            <UIcon name="i-heroicons-squares-2x2-solid" class="h-5 w-5 shrink-0" aria-hidden="true" />
            <span class="hidden font-medium sm:inline">後台</span>
        </template>
        <template #default="{ close }">
            <template v-for="(group, index) in ownerNavGroups" :key="group.label">
                <div v-if="index" class="my-1 h-px bg-main-50/10" />
                <NavGroup :id="`admin-menu-group-${index}`" :label="group.label" label-class="pb-1 pt-1.5">
                    <li v-for="link in group.items" :key="link.to">
                        <MyHeaderMenuLink :item="link" :active="isActive(link.to)" @click="close" />
                    </li>
                </NavGroup>
            </template>
        </template>
    </MyHeaderDropdownMenu>
</template>

<script setup lang="ts">
const { ownerNavGroups, isActive, isOwnerActive } = useSiteNav()
</script>
