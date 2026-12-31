<template>
    <!-- 商店休假提示：商店列表、商品頁、購物車共用，說明文字與預計恢復日由 utils/shopVacation.ts 產生 -->
    <UAlert
        color="ochre"
        variant="subtle"
        icon="i-heroicons-moon"
        :title="getVacationMessage(active)"
        :description="description || undefined"
        role="status"
    />
</template>

<script setup lang="ts">
import { getVacationMessage, getVacationReturnText, type ActiveVacation } from "~/utils/shopVacation"

const props = defineProps<{
    active: ActiveVacation
    hint?: string //接在預計恢復日後面的補充說明（例如可先加入購物車）
}>()

const description = computed(() => [getVacationReturnText(props.active.vacation), props.hint].filter(Boolean).join('，'))
</script>
