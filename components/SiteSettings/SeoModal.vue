<template>
    <FormModal
        v-model="isOpen"
        title="搜尋與分享"
        description="搜尋引擎與分享到 LINE、Facebook 時顯示的全站預設內容；模型展示頁、商品頁會改用自己的描述與照片。"
        icon="i-heroicons-share"
        :error="errorMessage"
        :busy="submitting"
        :submit-disabled="loadFailed || !base"
        :dirty="isDirty"
        @submit="submit"
    >
        <template v-if="base">
            <FormSection title="網站描述" :columns="1">
                <MyFormGroup label="描述" :hint="`${form.description.length}/${SITE_DESCRIPTION_MAX_LENGTH}`" required>
                    <UTextarea v-model="form.description" :rows="3" autoresize :maxlength="SITE_DESCRIPTION_MAX_LENGTH" />
                </MyFormGroup>
                <p class="text-xs text-steel-600 dark:text-steel-300">搜尋結果通常只顯示前 80～120 個字，重點寫在前面。</p>
            </FormSection>
            <FormSection title="圖片" :columns="1">
                <ImageUploadField :spec="SITE_IMAGE_SPECS.og" preview-class="aspect-[1200/630] w-full max-w-xs rounded-lg bg-steel-100 dark:bg-steel-800" cover :src="imageSrc('og')" empty-text="未設定，分享時只有文字" :disabled="submitting" @select="file => setImage('og', file)" @remove="removeImage('og')" />
                <ImageUploadField :spec="SITE_IMAGE_SPECS.favicon" preview-class="h-16 w-16 rounded-lg bg-steel-100 dark:bg-steel-800" :src="imageSrc('favicon')" empty-text="預設圖示" :disabled="submitting" @select="file => setImage('favicon', file)" @remove="removeImage('favicon')" />
                <p class="text-xs text-steel-600 dark:text-steel-300">LINE、Facebook 會快取分享預覽，換圖後已分享過的連結可能要一段時間才會更新。</p>
            </FormSection>
        </template>
        <p v-else-if="!loadFailed" class="py-6 text-center text-sm text-steel-600 dark:text-steel-300" role="status">載入中…</p>
    </FormModal>
</template>

<script setup lang="ts">
import { SITE_DESCRIPTION_MAX_LENGTH, SITE_IMAGE_SPECS } from '~/utils/siteSetting'

// 網站設定：搜尋引擎描述、分享預覽圖、分頁圖示
const isOpen = defineModel<boolean>({ default: false })
const { form, base, loadFailed, errorMessage, isDirty, submitting, submit, setImage, removeImage, imageSrc } = useSiteSettingsForm(isOpen, settings => ({
    description: settings.description,
    ogImageUrl: settings.ogImageUrl,
    faviconUrl: settings.faviconUrl,
}))
</script>
