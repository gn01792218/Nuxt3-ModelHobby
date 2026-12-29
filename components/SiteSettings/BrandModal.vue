<template>
    <FormModal
        v-model="isOpen"
        title="網站名稱與 Logo"
        description="網站名稱用在瀏覽器分頁標題、搜尋結果與分享預覽；頁首顯示 Logo、主標與副標。"
        icon="i-heroicons-identification"
        :error="errorMessage"
        :busy="submitting"
        :submit-disabled="loadFailed || !base"
        :dirty="isDirty"
        @submit="submit"
    >
        <template v-if="base">
            <!-- 即時預覽：跟頁首同樣的深藍底 -->
            <div class="rounded-lg bg-main px-4 py-3 text-main-50" aria-label="頁首預覽">
                <SiteBrand :title="form.headerTitle" :accent="form.headerTitleAccent" :subtitle="form.headerSubtitle" :logo-src="imageSrc('logo')" />
            </div>
            <FormSection title="網站名稱與簡稱" :columns="1">
                <MyFormGroup label="網站名稱" :hint="`${form.siteName.length}/${SITE_NAME_MAX_LENGTH}`" required>
                    <MyInput v-model="form.siteName" :maxlength="SITE_NAME_MAX_LENGTH" :placeholder="DEFAULT_SITE_SETTINGS.siteName" />
                </MyFormGroup>
                <p class="text-xs text-steel-600 dark:text-steel-300">分頁標題會顯示成「頁面名稱 | {{ form.siteName || '網站名稱' }}」。</p>
                <MyFormGroup label="簡稱" :hint="`${form.shortName.length}/${SITE_SHORT_NAME_MAX_LENGTH}`" required>
                    <MyInput v-model="form.shortName" :maxlength="SITE_SHORT_NAME_MAX_LENGTH" :placeholder="DEFAULT_SITE_SETTINGS.shortName" />
                </MyFormGroup>
                <p class="text-xs text-steel-600 dark:text-steel-300">用在通知信的寄件人與主旨開頭，例如「【{{ form.shortName || '簡稱' }}】訂單已成立」。</p>
            </FormSection>
            <FormSection title="頁首文字" hint="主標與重點文字至少填一個" :columns="3">
                <MyFormGroup label="主標">
                    <MyInput v-model="form.headerTitle" :maxlength="SITE_HEADER_TEXT_MAX_LENGTH" :placeholder="DEFAULT_SITE_SETTINGS.headerTitle" />
                </MyFormGroup>
                <MyFormGroup label="重點文字（粉紅色）">
                    <MyInput v-model="form.headerTitleAccent" :maxlength="SITE_HEADER_TEXT_MAX_LENGTH" :placeholder="DEFAULT_SITE_SETTINGS.headerTitleAccent" />
                </MyFormGroup>
                <MyFormGroup label="副標（選填）">
                    <MyInput v-model="form.headerSubtitle" :maxlength="SITE_HEADER_TEXT_MAX_LENGTH" :placeholder="DEFAULT_SITE_SETTINGS.headerSubtitle" />
                </MyFormGroup>
                <p class="text-xs text-steel-600 dark:text-steel-300 sm:col-span-full">每欄最多 {{ SITE_HEADER_TEXT_MAX_LENGTH }} 個字；文字太長在手機上會擠到會員按鈕，請看上方預覽確認。</p>
            </FormSection>
            <FormSection title="Logo" :columns="1">
                <ImageUploadField :spec="SITE_IMAGE_SPECS.logo" preview-class="h-16 w-16 rounded-lg bg-main" empty-class="text-main-100" :src="imageSrc('logo')" empty-text="預設圖示" :disabled="submitting" @select="file => setImage('logo', file)" @remove="removeImage('logo')" />
            </FormSection>
        </template>
        <p v-else-if="!loadFailed" class="py-6 text-center text-sm text-steel-600 dark:text-steel-300" role="status">載入中…</p>
    </FormModal>
</template>

<script setup lang="ts">
import { DEFAULT_SITE_SETTINGS, SITE_IMAGE_SPECS, SITE_HEADER_TEXT_MAX_LENGTH, SITE_NAME_MAX_LENGTH, SITE_SHORT_NAME_MAX_LENGTH } from '~/utils/siteSetting'

// 網站設定：網站名稱、頁首主標／重點文字／副標、Logo
const isOpen = defineModel<boolean>({ default: false })
const { form, base, loadFailed, errorMessage, isDirty, submitting, submit, setImage, removeImage, imageSrc } = useSiteSettingsForm(isOpen, settings => ({
    siteName: settings.siteName,
    shortName: settings.shortName,
    headerTitle: settings.headerTitle,
    headerTitleAccent: settings.headerTitleAccent,
    headerSubtitle: settings.headerSubtitle,
    logoUrl: settings.logoUrl,
}))
</script>
