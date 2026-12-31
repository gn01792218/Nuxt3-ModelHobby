<template>
    <!-- 休假設定的一組欄位（全站商店、我的商店共用） -->
    <FormSection :title="title" :hint="hint" :columns="1">
        <div class="flex flex-wrap items-center gap-3">
            <UToggle v-model="form.enabled" :aria-label="`${title}休假`" />
            <span class="text-sm text-steel-700 dark:text-steel-200" aria-hidden="true">{{ form.enabled ? '休假模式（依下方期間生效）' : '營業中（內容會保留）' }}</span>
            <UBadge :color="status.active ? 'ochre' : 'gray'" variant="subtle" :label="`目前：${status.label}`" />
        </div>
        <MyFormGroup label="休假說明（選填）" :hint="`${form.message.length}/${VACATION_MESSAGE_MAX_LENGTH}`">
            <MyInput v-model="form.message" :maxlength="VACATION_MESSAGE_MAX_LENGTH" :placeholder="`留空顯示「${defaultMessage}」`" />
        </MyFormGroup>
        <div class="grid gap-4 sm:grid-cols-2">
            <MyFormGroup label="開始日（選填）" hint="不填就立即開始">
                <DateField v-model="form.startDate" :label="`${title}開始日`" />
            </MyFormGroup>
            <MyFormGroup label="結束日（選填）" hint="休到當天結束，隔天自動恢復營業">
                <DateField v-model="form.endDate" :label="`${title}結束日`" />
            </MyFormGroup>
        </div>
        <MyFormGroup v-if="!form.endDate" label="預計恢復營業日（選填）" hint="只顯示給買家看，不會自動恢復；沒填結束日、想先告知大概日期時使用">
            <DateField v-model="form.returnDate" :label="`${title}預計恢復營業日`" />
        </MyFormGroup>
        <p v-if="previewText" class="text-xs text-steel-600 dark:text-steel-300">前台顯示：{{ previewText }}</p>
    </FormSection>
</template>

<script setup lang="ts">
import { VACATION_MESSAGE_MAX_LENGTH, fromVacationForm, getVacationMessage, getVacationReturnText, getVacationStatus, type VacationForm, type VacationKind } from "~/utils/shopVacation"

const props = defineProps<{
    title: string
    hint: string
    kind: VacationKind
}>()
const form = defineModel<VacationForm>({ required: true })

//依目前填的內容即時顯示狀態與買家會看到的文字，儲存前就能確認
const draft = computed(() => fromVacationForm(form.value))
const status = computed(() => getVacationStatus(draft.value))
const defaultMessage = computed(() => getVacationMessage({ kind: props.kind, vacation: { ...draft.value, message: '' } }))
const previewText = computed(() => form.value.enabled
    ? [getVacationMessage({ kind: props.kind, vacation: draft.value }), getVacationReturnText(draft.value)].filter(Boolean).join('，')
    : '')
</script>
