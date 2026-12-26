<template>
    <!-- 後台頁面的側邊欄（在 layouts/default.vue 依網址顯示）：桌機固定在內容左側，手機變成內容上方可左右滑的一列 -->
    <!-- 頁面底色 main-900 上的文字對比：一般項目 main-50、分組標題 main-200、目前頁面 acent-50 疊在 acent-300/20 膠囊底上，皆 4.5:1 以上 -->
    <nav v-if="ownerNavGroups.length" aria-label="後台選單"
        class="md:sticky md:top-[calc(var(--header-height,60px)+1.5rem)] md:w-52 md:shrink-0 md:rounded-xl md:bg-main-950/60 md:p-3 md:ring-1 md:ring-main-50/10">
        <div ref="scrollerRef" class="relative -mx-4 flex gap-4 overflow-x-auto px-4 pb-2 sm:-mx-10 sm:px-10 md:mx-0 md:flex-col md:gap-4 md:overflow-visible md:px-0 md:pb-0">
            <div v-for="(group, index) in ownerNavGroups" :key="group.label" class="shrink-0">
                <p :id="`admin-side-nav-group-${index}`" class="mb-1 px-3 text-xs font-bold tracking-wider text-main-200">{{ group.label }}</p>
                <ul :aria-labelledby="`admin-side-nav-group-${index}`" class="flex gap-1 md:flex-col">
                    <li v-for="link in group.items" :key="link.to">
                        <NuxtLink :to="link.to" :aria-current="isActive(link.to) ? 'page' : undefined"
                            class="flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300 motion-reduce:transition-none md:rounded-lg md:py-2"
                            :class="isActive(link.to) ? 'bg-acent-300/20 text-acent-50 ring-1 ring-inset ring-acent-300/50' : 'text-main-50 hover:bg-main-50/10'">
                            <UIcon :name="link.icon" class="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>{{ link.label }}</span>
                        </NuxtLink>
                    </li>
                </ul>
            </div>
        </div>
    </nav>
</template>

<script setup lang="ts">
// 項目與分組來自 useSiteNav 的站長後台選單（跟頁首「後台」選單同一份）；子頁面（例如模型詳細頁）不點亮任何項目
const { ownerNavGroups, isActive } = useSiteNav()
const route = useRoute()
const scrollerRef = ref<HTMLElement | null>(null)

//手機橫向列：目前頁面的項目捲到可見範圍中間（桌機不會橫向捲動，不受影響）
function scrollActiveIntoView() {
    const scroller = scrollerRef.value
    const active = scroller?.querySelector<HTMLElement>('[aria-current="page"]')
    if (!scroller || !active || scroller.scrollWidth <= scroller.clientWidth) return
    const { left: scrollerLeft } = scroller.getBoundingClientRect()
    const { left, width } = active.getBoundingClientRect()
    scroller.scrollLeft += left - scrollerLeft - (scroller.clientWidth - width) / 2
}
onMounted(scrollActiveIntoView)
watch(() => route.path, () => nextTick(scrollActiveIntoView))
</script>
