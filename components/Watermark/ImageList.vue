<template>
    <div>
        <FileInput multiple :disabled="list.compressing.value" @select="(files) => list.addFiles(files)" />
        <p v-if="list.compressing.value" class="mt-1 text-xs text-steel-600 dark:text-steel-300">圖片處理中…</p>
        <p v-if="list.items.value.length && settingLoaded && !list.ready.value" class="mt-1 text-xs text-steel-600 dark:text-steel-300">
            尚未設定浮水印內容，<NuxtLink to="/User/MyModel/Watermark" class="text-acent-600 dark:text-acent-300 underline">前往浮水印設定</NuxtLink>
        </p>
        <div v-if="list.items.value.length" class="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div v-for="(item, index) in list.items.value" :key="item.key" class="space-y-2 rounded-md bg-white p-2 ring-1 ring-steel-200 dark:bg-steel-950 dark:ring-steel-700">
                <div class="relative">
                    <WatermarkPreviewCanvas
                        v-if="item.watermark && list.resolveItemWatermark(item)"
                        :src="item.preview"
                        :setting="list.resolveItemWatermark(item)!"
                        :position="list.resolvePosition(item)!"
                        alt="加浮水印後的預覽圖"
                    />
                    <img v-else-if="item.file" :src="item.preview" class="block h-auto w-full" alt="預覽圖">
                    <NuxtImg v-else :modifiers="{ rotate: null }" format="webp" sizes="200px" loading="lazy" :src="item.preview" class="block h-auto w-full" alt="預覽圖" />
                    <UButton class="absolute right-1 top-1" icon="i-heroicons-trash-solid" size="2xs" color="red" aria-label="移除圖片" @click="list.remove(index)" />
                </div>
                <p v-if="item.url && !list.canWatermark(item)" class="text-xs text-steel-600 dark:text-steel-300">
                    {{ isWatermarkedImage(item.url) ? '已加過浮水印' : '這張圖無法取回原檔，不能補加浮水印' }}
                </p>
                <template v-else>
                    <UCheckbox v-model="item.watermark" :disabled="!list.ready.value" label="加浮水印" />
                    <MySelect
                        v-if="item.watermark && watermarkOptions.length > 1"
                        :model-value="list.resolveItemWatermark(item)?.id"
                        :options="watermarkOptions"
                        option-attribute="label"
                        value-attribute="value"
                        size="xs"
                        aria-label="選擇浮水印"
                        @update:model-value="(value: number) => item.watermarkId = value"
                    />
                    <div v-if="item.watermark && !list.resolveItemWatermark(item)?.tile" class="flex items-center gap-2">
                        <span class="text-xs text-steel-600 dark:text-steel-300">位置</span>
                        <WatermarkPositionPicker :model-value="list.resolvePosition(item)" @update:model-value="(value) => item.position = value" />
                    </div>
                </template>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import type { WatermarkImageList } from '~/composables/useWatermarkImageList'
import { isWatermarkedImage } from '~/utils/watermark'

// 可逐張選擇加浮水印、使用哪組浮水印與位置的圖片上傳清單，狀態由呼叫端的 useWatermarkImageList 管理
const props = defineProps<{ list: WatermarkImageList }>()

// 只列內容可用的浮水印，預設那組標在名稱後面
const watermarkOptions = computed(() => props.list.readyWatermarks.value.map(watermark => ({
    value: watermark.id,
    label: watermark.isDefault ? `${watermark.name}（預設）` : watermark.name,
})))

const settingLoaded = ref(false)
onMounted(async () => {
    await props.list.loadWatermarks()
    settingLoaded.value = true
})
</script>
