<template>
    <nav>
        <ul class="flex items-center gap-6">
            <li v-for="navItem in navs" :key="navItem.label">
                <section v-if="!navItem.childs">
                    <UIcon v-if="navItem.icon" :name="navItem.icon" />
                    <NuxtLink :class="[!user && navItem.authority !== Authority.All ? 'text-slate-400' : '']"
                        :to="navItem.to"> {{ navItem.label }} </NuxtLink>
                </section>
                <section v-else>
                    <UIcon v-if="navItem.icon" :name="navItem.icon" />
                    <span>{{ navItem.label }}</span>
                    <ul>
                       <template v-for="nav in navItem.childs" :key="nav.label">
                        <li v-if="isNavVisible(nav)">
                         <NuxtLink :class="[isNavDisabled(nav) ? 'text-slate-400' : '']"
                         :to="nav.to"> {{ nav.label }} </NuxtLink>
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