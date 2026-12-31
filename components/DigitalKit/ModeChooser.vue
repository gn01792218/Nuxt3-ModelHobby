<template>
    <UModal v-model="isOpen" :prevent-close="!dismissible">
        <ModalLayout title="選擇組裝方式" description="之後也可以隨時切換。" icon="i-heroicons-wrench-screwdriver" :busy="!dismissible" @close="isOpen = false">
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                    v-for="option in OPTIONS"
                    :key="option.mode"
                    type="button"
                    class="rounded-xl p-4 text-left ring-2 transition focus-visible:outline-none focus-visible:ring-acent-400 motion-reduce:transition-none"
                    :class="current === option.mode ? 'bg-main-50 ring-main-500 dark:bg-main-900/50' : 'bg-steel-50 ring-steel-200 hover:ring-main-400 dark:bg-white/5 dark:ring-white/15'"
                    @click="emit('choose', option.mode)"
                >
                    <UIcon :name="option.icon" class="h-7 w-7 text-main-600 dark:text-main-300" aria-hidden="true" />
                    <p class="mt-2 font-bold text-steel-900 dark:text-steel-50">{{ KIT_MODE_LABELS[option.mode] }}</p>
                    <p class="mt-1 text-sm text-steel-600 dark:text-steel-300">{{ option.description }}</p>
                </button>
            </div>
        </ModalLayout>
    </UModal>
</template>

<script setup lang="ts">
import type { KitMode } from '~/types/digitalKit'
import { KIT_MODE_LABELS } from '~/utils/digitalKit'

// 組裝方式：自由模式不限順序（還是要先有身體才能裝手），說明書模式照步驟一步一步來；第一次選擇前不能關閉（busy 停用關閉鈕）
defineProps<{ current: KitMode | null, dismissible: boolean }>()
const emit = defineEmits<{ choose: [mode: KitMode] }>()
const isOpen = defineModel<boolean>({ default: false })

const OPTIONS: { mode: KitMode, icon: string, description: string }[] = [
    { mode: 'manual', icon: 'i-heroicons-book-open', description: '照說明書的步驟一步一步來，畫面會標出這一步要剪、要裝的零件，需要時按說明書按鈕看對照圖，第一次組裝推薦。' },
    { mode: 'free', icon: 'i-heroicons-puzzle-piece', description: '不限順序，想先裝哪個就裝哪個；只要零件接得上（例如手臂要先有身體）就能裝。' },
]
</script>
