<template>
    <!-- 後台頁面的側邊欄（在 layouts/default.vue 依網址顯示）：lg 以上固定在內容左側，以下變成內容上方可左右滑的一列 -->
    <!-- lg 才放左側：側邊欄佔約 240px，平板寬度放左側會讓後台頁面依螢幕寬度切換的格線欄數擠在一起 -->
    <nav v-if="ownerNavGroups.length" aria-label="後台選單"
        class="lg:sticky lg:top-[calc(var(--header-height,60px)+1.5rem)] lg:w-52 lg:shrink-0 lg:rounded-xl lg:bg-main-950/60 lg:p-3 lg:ring-1 lg:ring-main-50/10">
        <!-- 上下留 py-1：橫向捲動容器會裁掉外側的焦點框 -->
        <div ref="scrollerRef" class="relative -mx-4 flex gap-4 overflow-x-auto px-4 py-1 sm:-mx-10 sm:px-10 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0 lg:py-0">
            <NavGroup v-for="(group, index) in ownerNavGroups" :id="`admin-side-nav-group-${index}`" :key="group.label" :label="group.label"
                class="shrink-0" label-class="mb-1" list-class="flex gap-1 lg:flex-col">
                <li v-for="link in group.items" :key="link.to">
                    <NavPillLink :item="link" :active="isActive(link.to)" class="whitespace-nowrap lg:w-full lg:rounded-lg lg:py-2" />
                </li>
            </NavGroup>
        </div>
    </nav>
</template>

<script setup lang="ts">
// 項目與分組來自 useSiteNav 的站長後台選單（跟頁首「後台」選單同一份）；子頁面（例如模型詳細頁）不點亮任何項目
const { ownerNavGroups, isActive } = useSiteNav()
const route = useRoute()
const scrollerRef = ref<HTMLElement | null>(null)

//橫向列：目前頁面的項目捲到可見範圍中間（lg 以上不會橫向捲動，不受影響）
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
