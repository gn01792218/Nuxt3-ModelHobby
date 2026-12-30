<template>
    <div class="space-y-2">
        <p class="text-sm text-steel-300">
            LINE、Instagram 等 App 開啟連結時常常不帶來源，會被算成「直接進入」。分享前把網址貼在這裡，按要分享的平台複製加上標記的連結，就能正確歸類。
        </p>
        <UInput v-model="url" placeholder="要分享的本站網址" aria-label="要分享的本站網址" />
        <p v-if="url && !isValid" class="text-xs text-acent-300">請輸入完整網址（https:// 開頭）</p>
        <div class="flex flex-wrap gap-2">
            <UButton
                v-for="tag in SHARE_SOURCE_TAGS"
                :key="tag"
                size="xs"
                color="primary"
                variant="outline"
                icon="i-heroicons-clipboard-document"
                :disabled="!isValid"
                :label="`複製 ${getSourceLabel(tag)} 用的連結`"
                @click="copy(tag)"
            />
        </div>
    </div>
</template>

<script setup lang="ts">
import { buildTaggedShareUrl, getSourceLabel, SHARE_SOURCE_TAGS } from '~/utils/pageView'

// 產生帶來源標記（utm_source）的分享連結，預設是首頁；其他頁面把網址貼進來即可
const { siteUrl } = useRuntimeConfig().public
const { copyText } = useCopyText()
const url = ref(`${String(siteUrl).replace(/\/+$/, '')}/`)
const isValid = computed(() => !!buildTaggedShareUrl(url.value, 'x'))

function copy(tag: string) {
    const tagged = buildTaggedShareUrl(url.value, tag)
    if (tagged) copyText(tagged, tagged)
}
</script>
