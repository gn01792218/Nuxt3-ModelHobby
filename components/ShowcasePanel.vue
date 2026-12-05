<template>
    <!-- 前台卡片列表的大地色底框（首頁探索區、商店列表共用）：跟上方藍天(main)區塊做出區隔；內距保持精簡，讓卡片多佔寬度 -->
    <div class="rounded-3xl bg-gradient-to-b from-earth-500 to-earth-800 p-2 shadow-inner sm:p-4">
        <slot />
    </div>
</template>
