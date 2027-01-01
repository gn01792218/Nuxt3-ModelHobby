<template>
    <UModal v-model="open">
        <ModalLayout title="拍好了！" description="看看這張滿不滿意，不喜歡就重拍。" icon="i-heroicons-camera" @close="open = false">
            <img v-if="url" :src="url" :alt="`${title} 完成圖`" class="mx-auto max-h-[50dvh] w-auto rounded-lg bg-steel-900 object-contain shadow-lg ring-4 ring-white dark:ring-steel-800">
            <!-- 觸控裝置：下載只會存到「檔案」，改教長按圖片存到相簿（iPhone 與 Android 名稱不同） -->
            <template v-if="touch">
                <ol class="flex items-center justify-center gap-2 text-sm text-steel-700 dark:text-steel-200" aria-label="存到相簿的步驟">
                    <li class="flex items-center gap-1.5 rounded-full bg-main-50 px-3 py-1.5 font-bold dark:bg-main-950">
                        <UIcon name="i-heroicons-finger-print" class="h-5 w-5 shrink-0 text-main-600 dark:text-main-300" aria-hidden="true" />長按圖片
                    </li>
                    <li aria-hidden="true"><UIcon name="i-heroicons-arrow-right-16-solid" class="h-4 w-4 text-steel-500 dark:text-steel-400" /></li>
                    <li class="flex items-center gap-1.5 rounded-full bg-main-50 px-3 py-1.5 font-bold dark:bg-main-950">
                        <UIcon name="i-heroicons-photo" class="h-5 w-5 shrink-0 text-main-600 dark:text-main-300" aria-hidden="true" />存到相簿
                    </li>
                </ol>
                <p class="text-center text-xs text-steel-600 dark:text-steel-300">iPhone 選「加入照片」，Android 選「下載圖片」<template v-if="canShare">；也可以按「分享」傳給朋友或存到相簿</template></p>
            </template>
            <!-- 額外內容（收禮者頁面放商店的其他數位套件）：點了連結先關掉預覽，換頁確認才不會疊在預覽上 -->
            <div v-if="$slots.default" @click="closeOnLink">
                <slot />
            </div>
            <template #footer-start>
                <UButton color="gray" variant="ghost" icon="i-heroicons-arrow-path" label="重拍" @click="open = false" />
            </template>
            <template #footer>
                <UButton v-if="!touch" color="gray" icon="i-heroicons-arrow-down-tray" label="下載圖片" @click="emit('save')" />
                <UButton v-if="canShare" color="primary" icon="i-heroicons-share" label="分享" @click="emit('share')" />
            </template>
        </ModalLayout>
    </UModal>
</template>

<script setup lang="ts">
// 拍照模式按下快門後的照片預覽：確定滿意再儲存或分享，不滿意按「重拍」回到觀景窗
// touch：觸控裝置（iOS 的下載會存到「檔案」而不是相簿，改教長按圖片存到相簿）；canShare：裝置支援系統分享檔案
defineProps<{ url: string | null, title: string, touch: boolean, canShare: boolean }>()
const emit = defineEmits<{ save: [], share: [] }>()
const open = defineModel<boolean>({ required: true })

function closeOnLink(event: MouseEvent) {
    if ((event.target as Element | null)?.closest('a')) open.value = false
}
</script>
