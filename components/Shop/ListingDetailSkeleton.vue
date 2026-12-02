<template>
    <!-- 商品明細載入中的骨架畫面：版面對應 pages/shop/[listingId].vue（md 以上左圖右資訊、手機上下排列） -->
    <div class="mx-auto max-w-5xl motion-safe:animate-pulse" role="status" aria-live="polite">
        <span class="sr-only">商品載入中…</span>
        <div class="mb-3 h-5 w-24 rounded bg-steel-800" />
        <div class="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div class="aspect-[4/3] w-full min-w-0 rounded-md bg-steel-800" />
            <div class="min-w-0 space-y-4">
                <div class="h-8 w-3/4 rounded bg-steel-800" />
                <div class="flex gap-2">
                    <div v-for="n in 3" :key="n" class="h-6 w-16 rounded-full bg-steel-800" />
                </div>
                <div class="h-9 w-32 rounded bg-steel-800" />
                <div class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-3">
                    <template v-for="n in 3" :key="n">
                        <div class="h-4 w-16 rounded bg-steel-800" />
                        <div class="h-4 w-2/3 rounded bg-steel-800" />
                    </template>
                </div>
                <div class="h-11 w-full rounded-md bg-steel-800" />
            </div>
        </div>
    </div>
</template>
