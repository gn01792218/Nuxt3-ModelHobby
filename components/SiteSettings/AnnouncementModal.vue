<template>
    <FormModal
        v-model="isOpen"
        title="全站公告"
        description="顯示在前台每一頁的頁首最上方（後台頁面不顯示）；訪客可以關閉，公告文字或連結修改後會重新顯示。"
        icon="i-heroicons-megaphone"
        :error="errorMessage"
        :busy="submitting"
        :submit-disabled="loadFailed || !base"
        :dirty="isDirty"
        @submit="submit"
    >
        <template v-if="base">
            <div v-if="form.text" class="overflow-hidden rounded-lg ring-1 ring-steel-300 dark:ring-steel-600" aria-label="公告預覽">
                <SiteAnnouncement preview :items="[toSiteAnnouncementItem(previewAnnouncement)]" />
            </div>
            <FormSection title="公告內容" :columns="1">
                <div class="flex items-center gap-3">
                    <UToggle v-model="form.enabled" aria-label="顯示公告" />
                    <span class="text-sm text-steel-700 dark:text-steel-200" aria-hidden="true">{{ form.enabled ? '顯示公告' : '不顯示（內容會保留）' }}</span>
                </div>
                <MyFormGroup label="公告文字" :hint="`${form.text.length}/${ANNOUNCEMENT_TEXT_MAX_LENGTH}`" :required="form.enabled">
                    <MyInput v-model="form.text" :maxlength="ANNOUNCEMENT_TEXT_MAX_LENGTH" placeholder="例如：年假期間 1/25～2/2 暫停出貨" />
                </MyFormGroup>
                <MyFormGroup label="連結（選填）" hint="站內頁面填 / 開頭的路徑，例如 /shop；外部網址要 https:// 開頭（在新分頁開啟）">
                    <MyInput v-model="form.link" :maxlength="ANNOUNCEMENT_LINK_MAX_LENGTH" placeholder="/shop" />
                </MyFormGroup>
                <MyFormGroup v-if="form.link.trim()" label="按鈕文字（選填）" :hint="`顯示在公告右側，空白顯示「${DEFAULT_ANNOUNCEMENT_BUTTON_TEXT}」；${form.buttonText.length}/${ANNOUNCEMENT_BUTTON_TEXT_MAX_LENGTH}`">
                    <MyInput v-model="form.buttonText" :maxlength="ANNOUNCEMENT_BUTTON_TEXT_MAX_LENGTH" placeholder="例如：立即領取" />
                </MyFormGroup>
                <MyFormGroup label="樣式">
                    <URadioGroup v-model="form.tone" :options="TONE_OPTIONS" :ui="{ fieldset: 'flex flex-wrap gap-x-6 gap-y-2' }" />
                </MyFormGroup>
            </FormSection>
            <FormSection title="顯示期間" hint="都不填就一直顯示到關閉為止">
                <DateField v-model="form.startDate" label="開始日（選填）" />
                <DateField v-model="form.endDate" label="結束日（選填，顯示到當天結束）" />
            </FormSection>
        </template>
        <p v-else-if="!loadFailed" class="py-6 text-center text-sm text-steel-600 dark:text-steel-300" role="status">載入中…</p>
    </FormModal>
</template>

<script setup lang="ts">
import { fromCouponPeriod, toCouponPeriod } from '~/utils/coupon'
import { ANNOUNCEMENT_BUTTON_TEXT_MAX_LENGTH, ANNOUNCEMENT_LINK_MAX_LENGTH, ANNOUNCEMENT_TEXT_MAX_LENGTH, AnnouncementTone, DEFAULT_ANNOUNCEMENT_BUTTON_TEXT, toSiteAnnouncementItem, type SiteSettings } from '~/utils/siteSetting'

// 網站設定：全站公告的文字、連結、樣式與顯示期間
const isOpen = defineModel<boolean>({ default: false })

const TONE_OPTIONS = [
    { value: AnnouncementTone.Info, label: '一般（桃紅色）' },
    { value: AnnouncementTone.Warning, label: '警示（黃色，例如暫停出貨）' },
]

function toPatch(form: { enabled: boolean, text: string, link: string, buttonText: string, tone: AnnouncementTone, startDate: Date | string | null, endDate: Date | string | null }): Partial<SiteSettings> {
    const period = toCouponPeriod(form.startDate, form.endDate)
    const link = form.link.trim()
    return {
        announcementEnabled: form.enabled,
        announcementText: form.text,
        announcementLink: link,
        //沒有連結就沒有按鈕，不留文字
        announcementButtonText: link ? form.buttonText.trim() : '',
        announcementTone: form.tone,
        announcementStartsAt: period.startsAt,
        announcementEndsAt: period.endsAt,
    }
}

const { form, base, loadFailed, errorMessage, isDirty, submitting, submit } = useSiteSettingsForm(isOpen, (settings) => {
    const period = fromCouponPeriod(settings.announcementStartsAt, settings.announcementEndsAt)
    return {
        enabled: settings.announcementEnabled,
        text: settings.announcementText,
        link: settings.announcementLink,
        buttonText: settings.announcementButtonText,
        tone: settings.announcementTone,
        startDate: period.startDate as Date | string | null,
        endDate: period.endDate as Date | string | null,
    }
}, { toPatch, successTitle: '已儲存公告' })

const previewAnnouncement = computed(() => ({ ...base.value!, ...toPatch(form.value) }))
</script>
