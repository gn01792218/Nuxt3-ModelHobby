<template>
    <!-- 卡片圖片角落的「有影片」標示：位置由呼叫端用 class 指定（例如 absolute bottom-2 right-2），點了照常觸發卡片本身的連結 -->
    <span class="pointer-events-none inline-flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-xs font-bold text-white ring-1 ring-white/40">
        <UIcon name="i-heroicons-play-solid" class="h-3.5 w-3.5" aria-hidden="true" />
        影片
    </span>
</template>
