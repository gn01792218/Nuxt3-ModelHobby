<template>
    <ul v-if="items.length" class="flex flex-wrap gap-2" aria-label="社群連結">
        <li v-for="link in items" :key="link.key">
            <a
                :href="link.url"
                target="_blank"
                rel="noopener noreferrer nofollow"
                class="inline-flex min-h-9 items-center gap-1 rounded-full bg-steel-800 px-3 py-1 text-sm text-steel-100 ring-1 ring-steel-500/40 transition-colors hover:bg-steel-700 hover:ring-acent-400/60"
            >
                <UIcon :name="link.key === 'website' ? 'i-heroicons-globe-alt' : 'i-heroicons-link'" class="h-4 w-4 shrink-0" aria-hidden="true" />{{ link.label }}
                <span class="sr-only">（另開新視窗）</span>
            </a>
        </li>
    </ul>
</template>

<script setup lang="ts">
import { getCreatorLinkItems, type CreatorLinks } from '~/utils/creator'

// 頻道的社群連結（頻道頁、作品頁的作者小卡共用）：依平台固定順序，只列有填的；沒有任何連結時不顯示
const props = defineProps<{ links: CreatorLinks }>()
const items = computed(() => getCreatorLinkItems(props.links))
</script>
