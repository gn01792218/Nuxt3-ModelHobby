<template>
    <FormSection title="尺寸">
        <MyFormGroup label="長">
            <MyInput v-model="form.length" type="number" placeholder="長" />
        </MyFormGroup>
        <MyFormGroup label="寬">
            <MyInput v-model="form.width" type="number" placeholder="寬" />
        </MyFormGroup>
        <MyFormGroup label="高">
            <MyInput v-model="form.height" type="number" placeholder="高" />
        </MyFormGroup>
        <MyFormGroup label="單位">
            <MySelect v-model="form.unit" :options="unitOptions" />
        </MyFormGroup>
    </FormSection>
</template>

<script setup lang="ts">
import { type ModelSize, SizeUnit } from '~/types/model'

// 模型尺寸欄位（新增模型、修改尺寸共用）；直接改傳入的 form，呼叫端要傳表單自己的複本
defineProps<{ form: ModelSize }>()
const unitOptions = Object.values(SizeUnit)
</script>
