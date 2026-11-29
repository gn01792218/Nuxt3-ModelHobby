<template>
    <p v-for="item in items" :key="item.status">{{ item.label }} ×{{ item.amount }}</p>
</template>

<script setup lang="ts">
import { type ModelStatus } from "~/types/model"

defineProps<{
    items: { status: ModelStatus, label: string, amount: number }[]
}>()
</script>
