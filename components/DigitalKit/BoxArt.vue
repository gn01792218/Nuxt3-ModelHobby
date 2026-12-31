<template>
    <img
        :src="getKitBoxArtUrl(slug)"
        :alt="decorative ? '' : `${title} 產品封繪`"
        class="aspect-[4/3] bg-steel-800 object-cover"
        :loading="eager ? 'eager' : 'lazy'"
        decoding="async"
        width="1200"
        height="900"
    >
</template>

<script setup lang="ts">
import { getKitBoxArtUrl } from '~/utils/digitalKit'

// 數位套件的產品封繪（public/kits/box-art/ 的靜態圖檔，npm run kit:box-art 產生）；寬度與圓角由呼叫端用 class 決定；旁邊已有套件名稱時傳 decorative 讓報讀略過
withDefaults(defineProps<{ slug: string, title: string, decorative?: boolean, eager?: boolean }>(), { decorative: false, eager: false })
</script>
