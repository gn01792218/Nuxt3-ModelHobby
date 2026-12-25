<template>
    <FormSection title="名稱">
        <MyFormGroup label="中文名稱" required>
            <MyInput v-model="form.name_zh" placeholder="中文名稱" />
        </MyFormGroup>
        <MyFormGroup label="英文名稱">
            <MyInput v-model="form.name_en" placeholder="英文名稱" />
        </MyFormGroup>
        <MyFormGroup label="展示名稱" class="sm:col-span-full">
            <MyInput v-model="form.display_name" placeholder="未填則顯示中文名稱" />
        </MyFormGroup>
    </FormSection>
    <FormSection title="規格">
        <MyFormGroup label="品牌">
            <ModelFormOptionSelect v-model="form.brand" kind="brand" />
        </MyFormGroup>
        <MyFormGroup label="產品編號">
            <MyInput v-model="form.article_number" placeholder="產品編號" />
        </MyFormGroup>
        <MyFormGroup label="類型">
            <MySelect v-model="form.type" :options="typeOptions" placeholder="選擇類型" />
        </MyFormGroup>
        <MyFormGroup label="比例">
            <ModelFormOptionSelect v-model="form.scale" kind="scale" />
        </MyFormGroup>
        <MyFormGroup label="題材">
            <ModelFormOptionSelect v-model="form.theme" kind="theme" />
        </MyFormGroup>
    </FormSection>
</template>

<script setup lang="ts">
import { type Model, ModelType } from '~/types/model'

// 模型名稱與規格欄位（新增模型、修改基本資料共用）；品牌、比例、題材的清單後台可設定，下拉旁可快速新增；直接改傳入的 form，呼叫端要傳表單自己的複本，不要傳 store 裡的資料
defineProps<{
    form: Pick<Model, 'name_zh' | 'name_en' | 'display_name' | 'brand' | 'article_number' | 'type' | 'scale' | 'theme'>
}>()

const typeOptions = Object.values(ModelType)
</script>
