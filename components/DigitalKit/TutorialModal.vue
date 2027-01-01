<template>
    <UModal v-model="isOpen">
        <ModalLayout :title="`操作教學 ${index + 1}/${STEPS.length}`" :subtitle="step.title" icon="i-heroicons-light-bulb" @close="isOpen = false">
            <div class="flex items-start gap-3">
                <span class="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-ochre-100 text-earth-700 dark:bg-ochre-400/20 dark:text-ochre-200" aria-hidden="true">
                    <UIcon :name="step.icon" class="h-7 w-7" />
                </span>
                <ul class="min-w-0 flex-1 list-disc space-y-1.5 pl-4 text-sm text-steel-700 dark:text-steel-200">
                    <li v-for="line in step.lines" :key="line">{{ line }}</li>
                </ul>
            </div>
            <DigitalKitGestureGuide v-if="step.gestures" />
            <!-- 目前在第幾頁 -->
            <div class="flex justify-center gap-1.5" aria-hidden="true">
                <span v-for="(_, dot) in STEPS" :key="dot" class="h-2 rounded-full transition-all motion-reduce:transition-none" :class="dot === index ? 'w-6 bg-main-500' : 'w-2 bg-steel-300 dark:bg-steel-600'" />
            </div>
            <template #footer-start>
                <UButton v-if="index > 0" color="gray" variant="ghost" icon="i-heroicons-chevron-left" label="上一步" @click="index--" />
            </template>
            <template #footer>
                <UButton v-if="index < STEPS.length - 1" color="primary" trailing icon="i-heroicons-chevron-right" label="下一步" @click="index++" />
                <UButton v-else color="primary" icon="i-heroicons-check" label="開始組裝" @click="isOpen = false" />
            </template>
        </ModalLayout>
    </UModal>
</template>

<script setup lang="ts">
// 完整的操作教學（剪下 → 組裝 → 3D 手勢），從畫面上的「？」按鈕打開；第一次操作時改由邊做邊教的提示泡泡（CoachTip）帶著做
const isOpen = defineModel<boolean>({ default: false })

const STEPS = [
    {
        title: '剪下零件',
        icon: 'i-heroicons-scissors',
        lines: [
            '點零件旁邊的細條（湯口）就能剪斷，正在閃爍的就是下一個要剪的。',
            '湯口全部剪斷，零件就會飛進畫面下方的零件列。',
            '板件有好幾片：單指拖曳可以移動板件，看到上下左右的板件；雙指捏合可以放大。',
            '右上角可以在「板件」與「模型」畫面之間切換。',
        ],
    },
    {
        title: '組裝',
        icon: 'i-heroicons-cursor-arrow-ripple',
        lines: [
            '點模型上發光的位置就能裝上；也可以按住零件列裡的零件，拖到發光處放開。',
            '也可以先點一下零件，再點模型上發光的位置。',
            '裝不上時零件會彈回去，畫面上方會說明原因。',
            '畫面上方的黃色提示照說明書的順序告訴你下一步做什麼，但想先裝哪個都可以。',
            '右下角的「說明書」可以翻看每一步的說明與對照圖。',
        ],
    },
    {
        title: '3D 畫面操作',
        icon: 'i-heroicons-hand-raised',
        gestures: true,
        lines: ['隨時可以轉動、縮放模型，從各個角度確認。'],
    },
]

const index = ref(0)
const step = computed(() => STEPS[index.value]!)
watch(isOpen, (open) => {
    if (open) index.value = 0
})
</script>
