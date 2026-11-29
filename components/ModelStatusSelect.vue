<template>
    <MySelect v-model="status" :options="modelStatusOptions" option-attribute="label" value-attribute="value"
        placeholder="選擇狀態" />
</template>

<script setup lang="ts">
import { ModelStatus } from "~/types/model"
import { modelStatusOptions } from "~/utils/modelStatus"

const status = defineModel<ModelStatus>()
</script>
