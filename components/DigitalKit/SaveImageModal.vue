<template>
    <UModal v-model="open">
        <ModalLayout title="儲存完成圖" icon="i-heroicons-photo" @close="open = false">
            <!-- 圖示步驟：長按圖片 → 選單裡的存圖項目（iPhone 與 Android 名稱不同） -->
            <ol class="flex items-center justify-center gap-2 text-sm text-steel-700 dark:text-steel-200" aria-label="存到相簿的步驟">
                <li class="flex items-center gap-1.5 rounded-full bg-main-50 px-3 py-1.5 font-bold dark:bg-main-950">
                    <UIcon name="i-heroicons-finger-print" class="h-5 w-5 shrink-0 text-main-600 dark:text-main-300" aria-hidden="true" />長按圖片
                </li>
                <li aria-hidden="true"><UIcon name="i-heroicons-arrow-right-16-solid" class="h-4 w-4 text-steel-500 dark:text-steel-400" /></li>
                <li class="flex items-center gap-1.5 rounded-full bg-main-50 px-3 py-1.5 font-bold dark:bg-main-950">
                    <UIcon name="i-heroicons-photo" class="h-5 w-5 shrink-0 text-main-600 dark:text-main-300" aria-hidden="true" />存到相簿
                </li>
            </ol>
            <p class="text-center text-xs text-steel-600 dark:text-steel-300">iPhone 選「加入照片」，Android 選「下載圖片」</p>
            <img v-if="url" :src="url" :alt="`${title} 完成圖`" class="mx-auto max-h-[55dvh] w-auto rounded-lg bg-steel-900 object-contain">
            <template #footer>
                <UButton v-if="canShare" color="primary" icon="i-heroicons-share" label="存到相簿／分享" @click="emit('share')" />
                <UButton color="gray" label="關閉" @click="open = false" />
            </template>
        </ModalLayout>
    </UModal>
</template>

<script setup lang="ts">
// 手機儲存完成圖：iOS 的下載會存到「檔案」而不是相簿（data URL 的「檢視」也打不開），改顯示圖片讓使用者長按存到相簿；支援系統分享的裝置另外可以用分享選單的「儲存影像」
defineProps<{ url: string | null, title: string, canShare: boolean }>()
const emit = defineEmits<{ share: [] }>()
const open = defineModel<boolean>({ required: true })
</script>
