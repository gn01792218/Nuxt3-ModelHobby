<template>
    <!-- 頁首「後台」選單：只有站長看得到，分組列出站長後台頁面；手機只顯示圖示 -->
    <MyHeaderDropdownMenu v-if="ownerNavGroups.length" label="後台選單" panel-id="admin-menu-panel" :active="isOwnerActive" button-class="h-10 px-2.5">
        <template #button>
            <UIcon name="i-heroicons-squares-2x2-solid" class="h-5 w-5 shrink-0" aria-hidden="true" />
            <span class="hidden font-medium sm:inline">後台</span>
        </template>
        <template #default="{ close }">
            <div v-for="(group, index) in ownerNavGroups" :key="group.label">
                <div v-if="index" class="my-1 h-px bg-main-50/10" />
                <p :id="`admin-menu-group-${index}`" class="px-3 pb-1 pt-1.5 text-xs font-bold tracking-wider text-main-200">{{ group.label }}</p>
                <ul :aria-labelledby="`admin-menu-group-${index}`">
                    <li v-for="link in group.items" :key="link.to">
                        <MyHeaderMenuLink :item="link" :active="isActive(link.to)" @click="close" />
                    </li>
                </ul>
            </div>
        </template>
    </MyHeaderDropdownMenu>
</template>

<script setup lang="ts">
const { ownerNavGroups, isActive, isOwnerActive } = useSiteNav()
</script>
