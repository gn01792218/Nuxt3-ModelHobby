<template>
    <p v-if="authors.length">
        創作者：<template v-for="(author, index) in authors" :key="author.creator ? `c${author.creator.id}` : `n${author.name}`">
            <span v-if="index > 0">、</span>
            <!-- 有頻道的作者可以點進頻道頁；阻止冒泡，放在可點的卡片裡時不會同時觸發卡片 -->
            <NuxtLink
                v-if="author.creator"
                :to="`/creator/${author.creator.slug}`"
                class="underline decoration-dotted underline-offset-2 transition-colors hover:text-acent-300"
                @click.stop
            >{{ author.name }}</NuxtLink>
            <span v-else>{{ author.name }}</span>
        </template>
    </p>
</template>

<script setup lang="ts">
import type { ResolvedAuthor } from '~/utils/creator'

// 「創作者：A、B」：有頻道的名稱連到頻道頁，沒有頻道的只顯示名稱；沒有作者時不顯示（文字顏色由呼叫端的 class 決定）
defineProps<{
    authors: ResolvedAuthor[]
}>()
</script>
