<template>
    <ol class="list-decimal space-y-1.5 pl-5 text-sm leading-relaxed">
        <li v-for="rule in ADD_ON_RULES" :key="rule.title"><b>{{ rule.title }}</b>：{{ rule.text }}</li>
    </ol>
</template>

<script setup lang="ts">
import { ADD_ON_RULES } from "~/utils/addOn"

// 加購規則（條款頁「加購優惠」段落與「加購規則」彈窗共用）；文字顏色沿用外層，文案集中在 utils/addOn.ts 的 ADD_ON_RULES
</script>
