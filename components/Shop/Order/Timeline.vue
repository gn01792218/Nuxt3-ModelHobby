<template>
    <ol class="space-y-0">
        <li v-for="(step, index) in steps" :key="step.key" class="relative flex gap-3 pb-4 last:pb-0" :aria-current="step.current ? 'step' : undefined">
            <span v-if="index < steps.length - 1" class="absolute left-[0.6875rem] top-6 h-[calc(100%-1.5rem)] w-0.5" :class="steps[index + 1].done ? 'bg-main-400' : 'bg-steel-600'" aria-hidden="true" />
            <span class="relative z-[1] flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2"
                :class="step.done ? 'border-main-400 bg-main-400 text-steel-950' : step.current ? 'border-ochre-300 bg-transparent text-ochre-300' : 'border-steel-500 bg-transparent text-steel-500'"
                aria-hidden="true">
                <UIcon v-if="step.done" :name="step.key === 'cancelled' ? 'i-heroicons-x-mark' : 'i-heroicons-check'" class="h-4 w-4" />
                <span v-else-if="step.current" class="h-2 w-2 rounded-full bg-ochre-300" />
            </span>
            <div class="min-w-0 pt-0.5">
                <p class="text-sm" :class="step.done ? 'text-steel-50' : step.current ? 'font-bold text-ochre-200' : 'text-steel-300'">
                    {{ step.label }}<span class="sr-only">（{{ step.done ? '已完成' : step.current ? '進行中' : '尚未進行' }}）</span>
                </p>
                <p v-if="step.time" class="text-xs text-steel-300">{{ formatOrderTime(step.time) }}</p>
            </div>
        </li>
    </ol>
</template>

<script setup lang="ts">
import { getOrderTimeline, type TimelineOrder } from "~/utils/orderTimeline"
import { formatOrderTime } from "~/utils/order"

// 訂單進度時間軸（買家訂單頁）：已完成的步驟打勾並顯示時間，下一個要等待的步驟標示進行中
const props = defineProps<{ order: TimelineOrder }>()
const steps = computed(() => getOrderTimeline(props.order))
</script>
