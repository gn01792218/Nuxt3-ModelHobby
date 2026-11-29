<template>
    <section class="p-0">
        <p>{{ groupTitle }} {{ cardList.length }} 款<template v-if="status !== undefined"> / {{ sumStatusAmount(cardList, status) }} 件</template></p>
        <ul class="grid gap-2 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
            <li class="border-2 mb-5" v-for="model in cardList" :key="model.id">
                <MyModelCard :model-data="model" :status="status" />
            </li>
        </ul>
    </section>
</template>
<script lang="ts" setup>
import { type Model, ModelStatus } from "../../types/model"
import { sumStatusAmount } from "../../utils/modelStatus"
defineProps<{
    groupTitle:string,
    cardList: Model[],
    status?: ModelStatus,
}>()
</script>