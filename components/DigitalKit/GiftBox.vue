<template>
    <section class="mx-auto flex max-w-md flex-col items-center py-8 text-center" aria-label="禮盒">
        <!-- 包裝紙包著產品盒：拆開時包裝紙往兩邊撕開、露出封繪 -->
        <button
            type="button"
            class="gift-box group relative w-72 max-w-full rounded-xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-acent-300 sm:w-80"
            :class="{ opening }"
            aria-label="拆開禮盒"
            @click="open"
        >
            <DigitalKitBoxArt :slug="slug" :title="title" eager class="w-full rounded-xl shadow-2xl ring-1 ring-white/20" />
            <span class="gift-paper gift-paper-left absolute inset-y-0 left-0 w-1/2 overflow-hidden rounded-l-xl bg-acent-600 shadow-xl" aria-hidden="true">
                <span class="absolute inset-y-0 right-0 w-3 bg-ochre-400" />
                <span class="absolute inset-x-0 top-1/2 h-6 -translate-y-1/2 bg-ochre-400" />
            </span>
            <span class="gift-paper gift-paper-right absolute inset-y-0 right-0 w-1/2 overflow-hidden rounded-r-xl bg-acent-600 shadow-xl" aria-hidden="true">
                <span class="absolute inset-y-0 left-0 w-3 bg-ochre-400" />
                <span class="absolute inset-x-0 top-1/2 h-6 -translate-y-1/2 bg-ochre-400" />
            </span>
            <span class="gift-bow absolute left-1/2 top-1/2 h-10 w-24 -translate-x-1/2 -translate-y-[85%]" aria-hidden="true">
                <span class="absolute left-1 top-1 h-8 w-10 -rotate-12 rounded-full border-[7px] border-ochre-300" />
                <span class="absolute right-1 top-1 h-8 w-10 rotate-12 rounded-full border-[7px] border-ochre-300" />
            </span>
        </button>
        <h2 class="mt-6 text-xl font-bold text-steel-50">你收到一盒「{{ title }}」！</h2>
        <p class="mt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm text-steel-200">
            <DigitalKitDifficulty :value="difficulty" />
            <span>{{ partCount }} 個零件</span>
        </p>
        <p class="mt-2 text-sm text-steel-200">{{ summary }}</p>
        <blockquote v-if="message" class="mt-4 whitespace-pre-line rounded-xl bg-white/5 px-4 py-3 text-steel-50 ring-1 ring-white/10">{{ message }}</blockquote>
        <UButton class="mt-6" size="lg" color="primary" icon="i-heroicons-gift" label="拆開禮盒" :disabled="opening" @click="open" />
    </section>
</template>

<script setup lang="ts">
// 第一次打開禮物的拆盒畫面：點禮盒或按鈕，包裝紙撕開露出產品封繪後進入工作台（減少動態效果時直接進入）
defineProps<{ slug: string, title: string, summary: string, message: string, difficulty: number, partCount: number }>()
const emit = defineEmits<{ opened: [] }>()

const opening = ref(false)
function open() {
    if (opening.value) return
    opening.value = true
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    setTimeout(() => emit('opened'), reduced ? 0 : 1400)
}
</script>

<style scoped>
.gift-box:not(.opening) {
    animation: gift-wiggle 2.4s ease-in-out infinite;
}
.gift-paper,
.gift-bow {
    transition: transform 0.7s cubic-bezier(0.3, 1.2, 0.6, 1), opacity 0.7s ease;
}
.opening .gift-paper-left {
    transform: translateX(-70%) rotate(-14deg);
    opacity: 0;
}
.opening .gift-paper-right {
    transform: translateX(70%) rotate(14deg);
    opacity: 0;
}
.opening .gift-bow {
    transform: translate(-50%, -260%) rotate(20deg);
    opacity: 0;
}
@keyframes gift-wiggle {
    0%, 80%, 100% { transform: rotate(0); }
    84% { transform: rotate(-3deg); }
    88% { transform: rotate(3deg); }
    92% { transform: rotate(-1.5deg); }
}
@media (prefers-reduced-motion: reduce) {
    .gift-box:not(.opening) { animation: none; }
    .gift-paper, .gift-bow { transition: none; }
}
</style>
