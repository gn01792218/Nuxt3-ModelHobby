<template>
    <!-- 文字色要在頁首深藍底（含捲動後的半透明底）上維持 4.5:1 以上對比：一般項目 main-50、未登入不可用的項目 steel-200、目前頁面 acent-200 -->
    <!-- 目前頁面的項目另加 acent-300 底線；非目前頁面保留透明底線，切換時不會跳動 -->
    <nav class="text-main-50">
        <ul class="flex items-center gap-6">
            <li v-for="navItem in navs" :key="navItem.label">
                <section v-if="!navItem.childs" :class="itemClass(isActive(navItem.to), isNavDisabled(navItem))">
                    <UIcon v-if="navItem.icon" :name="navItem.icon" />
                    <NuxtLink :to="navItem.to" :aria-current="isActive(navItem.to) ? 'page' : undefined"> {{ navItem.label }} </NuxtLink>
                </section>
                <section v-else>
                    <span :class="itemClass(isGroupActive(navItem), false)">
                        <UIcon v-if="navItem.icon" :name="navItem.icon" />
                        <span>{{ navItem.label }}</span>
                    </span>
                    <ul>
                       <template v-for="nav in navItem.childs" :key="nav.label">
                        <li v-if="isNavVisible(nav)">
                         <NuxtLink :class="itemClass(isActive(nav.to), isNavDisabled(nav))" :to="nav.to"
                         :aria-current="isActive(nav.to) ? 'page' : undefined"> {{ nav.label }} </NuxtLink>
                        </li>
                       </template>
                    </ul>
                </section>
            </li>
        </ul>
    </nav>
</template>

<script setup lang="ts">
import { Authority } from '~/types/Auth';
interface NavItem {
    label: string
    to: string
    icon?: string
    authority: Authority
    childs?: NavItem[]
}
const { user } = useUser()
const { isOwner } = useOwner()

function isNavVisible(nav: NavItem) {
    if (nav.authority === Authority.SUPER) return isOwner.value
    return true
}

function isNavDisabled(nav: NavItem) {
    return !user.value && nav.authority !== Authority.All
}

//目前頁面：在所有看得到的連結中取最符合目前網址的那個（子頁面也算，例如商品頁點亮「商店」）
const route = useRoute()
const activePath = computed(() => {
    const paths = navs.flatMap(item => item.childs ? item.childs.filter(isNavVisible).map(child => child.to) : [item.to])
    return findActiveNavPath(paths, route.path)
})
function isActive(to: string) {
    return !!to && activePath.value === to
}
function isGroupActive(item: NavItem) {
    return !!item.childs?.some(child => isNavVisible(child) && isActive(child.to))
}
function itemClass(active: boolean, disabled: boolean) {
    return [
        'inline-flex items-center gap-0.5 border-b-2 pb-0.5 transition-colors',
        active ? 'border-acent-300 text-acent-200' : 'border-transparent',
        !active && disabled ? 'text-steel-200' : '',
    ]
}

const navs: NavItem[] = [
    {
        label: '首頁',
        to: '/',
        icon: 'i-heroicons-home-solid',
        authority: Authority.All
    },
    {
        label: '商店',
        to: '/shop',
        icon: 'i-heroicons-shopping-bag-solid',
        authority: Authority.All
    },
    {
        label: '我的',
        to: '',
        icon: 'i-heroicons-user-16-solid',
        authority: Authority.MEMBER,
        childs: [
            {
                label:'我的收藏',
                to:'/User/WishList',
                authority:Authority.MEMBER
            },
            {
                label:'我的模型',
                to:'/User/MyModel',
                authority:Authority.SUPER
            },
            {
                label:'上架管理',
                to:'/User/MyModel/Shop',
                authority:Authority.SUPER
            },
        ]
    }

]

</script>