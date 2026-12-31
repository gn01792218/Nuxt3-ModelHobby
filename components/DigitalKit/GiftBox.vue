<template>
    <section class="mx-auto flex max-w-md flex-col items-center py-8 text-center" aria-label="禮盒">
        <button
            type="button"
            class="gift-box group relative h-44 w-44 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-acent-300 rounded-2xl"
            :class="{ opening }"
            aria-label="拆開禮盒"
            @click="open"
        >
            <span class="gift-lid absolute inset-x-[-8px] top-6 h-10 rounded-lg bg-acent-500 shadow-lg" aria-hidden="true">
                <span class="absolute inset-y-0 left-1/2 w-6 -translate-x-1/2 bg-ochre-300" />
            </span>
            <span class="absolute inset-x-0 bottom-0 top-16 rounded-xl bg-acent-600 shadow-xl" aria-hidden="true">
                <span class="absolute inset-y-0 left-1/2 w-6 -translate-x-1/2 bg-ochre-400" />
            </span>
            <span class="gift-bow absolute left-1/2 top-0 h-8 w-20 -translate-x-1/2" aria-hidden="true">
                <span class="absolute left-1 top-1 h-7 w-9 -rotate-12 rounded-full border-[6px] border-ochre-300" />
                <span class="absolute right-1 top-1 h-7 w-9 rotate-12 rounded-full border-[6px] border-ochre-300" />
            </span>
        </button>
        <h2 class="mt-6 text-xl font-bold text-steel-50">你收到一盒「{{ title }}」！</h2>
        <p class="mt-2 text-sm text-steel-200">{{ summary }}</p>
        <blockquote v-if="message" class="mt-4 whitespace-pre-line rounded-xl bg-white/5 px-4 py-3 text-steel-50 ring-1 ring-white/10">{{ message }}</blockquote>
        <UButton class="mt-6" size="lg" color="primary" icon="i-heroicons-gift" label="拆開禮盒" :disabled="opening" @click="open" />
    </section>
</template>

<script setup lang="ts">
// 第一次打開禮物的拆盒畫面：點禮盒或按鈕，盒蓋飛走後進入工作台（減少動態效果時直接進入）
defineProps<{ title: string, summary: string, message: string }>()
const emit = defineEmits<{ opened: [] }>()

const opening = ref(false)
function open() {
    if (opening.value) return
    opening.value = true
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    setTimeout(() => emit('opened'), reduced ? 0 : 700)
}
</script>

<style scoped>
.gift-box:not(.opening) {
    animation: gift-wiggle 2.4s ease-in-out infinite;
}
.gift-lid,
.gift-bow {
    transition: transform 0.6s cubic-bezier(0.3, 1.4, 0.6, 1), opacity 0.6s ease;
}
.opening .gift-lid {
    transform: translateY(-90px) rotate(-18deg);
    opacity: 0;
}
.opening .gift-bow {
    transform: translate(-50%, -110px) rotate(20deg);
    opacity: 0;
}
@keyframes gift-wiggle {
    0%, 80%, 100% { transform: rotate(0); }
    84% { transform: rotate(-4deg); }
    88% { transform: rotate(4deg); }
    92% { transform: rotate(-2deg); }
}
@media (prefers-reduced-motion: reduce) {
    .gift-box:not(.opening) { animation: none; }
    .gift-lid, .gift-bow { transition: none; }
}
</style>
