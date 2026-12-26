<template>
    <FormModal
        v-model="isOpen"
        title="聯絡資訊"
        description="登入的買家可在商品頁按「聯絡購買」查看這些聯絡方式，聯絡後由你私下提供匯款帳號；至少填一種聯絡方式商品頁才會顯示「聯絡購買」按鈕，全部留空即清除設定。"
        icon="i-heroicons-chat-bubble-left-right"
        :error="errorMessage"
        :busy="submitting"
        :submit-disabled="loadFailed"
        :dirty="isDirty"
        @submit="submit"
    >
        <FormSection title="聯絡方式">
            <MyFormGroup v-for="field in FIELDS" :key="field.key" :label="field.label">
                <MyInput v-model="form[field.key]" />
            </MyFormGroup>
        </FormSection>
        <FormSection title="聯絡購買訊息" :columns="1">
            <MyFormGroup label="訊息開頭" :hint="`${form.buyMessage.length}/${BUY_MESSAGE_MAX_LENGTH}`">
                <UTextarea v-model="form.buyMessage" :rows="2" autoresize :maxlength="BUY_MESSAGE_MAX_LENGTH" :placeholder="DEFAULT_BUY_MESSAGE" />
            </MyFormGroup>
            <p class="text-xs text-steel-600 dark:text-steel-300">買家按「聯絡購買」時會看到一段可複製的訊息：開頭用這裡的文字（留空用「{{ DEFAULT_BUY_MESSAGE }}」），後面自動接上商品名稱、售價、品牌、商品貨號、商品頁網址，以及「數量：」「取貨方式：面交」。</p>
        </FormSection>
    </FormModal>
</template>

<script setup lang="ts">
import useShopAPI from "~/composables/api/useShopAPI"
import { BUY_MESSAGE_MAX_LENGTH, CONTACT_METHOD_KEYS, EMPTY_CONTACT_INFO, normalizeContactInfo, validateContactInfo } from "~/utils/shopContactInfo"
import { DEFAULT_BUY_MESSAGE } from "~/utils/contactMessage"
import type { ShopContactInfo } from "~/types/shop"

const FIELDS: { key: typeof CONTACT_METHOD_KEYS[number], label: string }[] = [
    { key: 'lineId', label: 'LINE ID' },
    { key: 'email', label: 'Email' },
    { key: 'phone', label: '電話' },
]

const isOpen = defineModel<boolean>({ default: false })

const { getContactInfo, updateContactInfo } = useShopAPI()
const { sendToast } = useMyToast()

const form = ref<ShopContactInfo>({ ...EMPTY_CONTACT_INFO })
//載入失敗時不能用空白表單當初始值，否則直接儲存會把原本的設定清掉
const loadFailed = ref(false)
const errorMessage = ref('')

//有修改時點外面不會關閉，改為確認是否放棄（FormModal）
const { isDirty, markClean } = useFormDirty(() => form.value)
watch(isOpen, async (open) => {
    if (!open) return
    errorMessage.value = ''
    loadFailed.value = false
    const current = await getContactInfo()
    if (current === null) {
        loadFailed.value = true
        errorMessage.value = '目前的設定載入失敗，請關閉後再試一次'
        return
    }
    form.value = normalizeContactInfo(current)
    markClean()
}, { immediate: true })

const { submitting, submit } = useSubmitting(async () => {
    if (loadFailed.value) return
    errorMessage.value = validateContactInfo(form.value) ?? ''
    if (errorMessage.value) return
    const saved = await updateContactInfo(normalizeContactInfo(form.value))
    if (!saved) return
    sendToast({ title: '已儲存聯絡資訊', color: 'green', icon: 'i-heroicons-information-circle' })
    isOpen.value = false
})
</script>
