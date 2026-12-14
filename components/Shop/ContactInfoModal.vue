<template>
    <FormModal v-slot="{ requestClose }" v-model="isOpen" :busy="saving" :dirty="isDirty">
        <div class="space-y-4 p-4">
            <div>
                <h2 class="text-lg font-bold">聯絡資訊</h2>
                <p class="mt-1 text-sm text-steel-500">登入的買家可在商品頁按「聯絡購買」查看這些聯絡方式，聯絡後由你私下提供匯款帳號；至少填一種商品頁才會顯示「聯絡購買」按鈕，全部留空即清除設定。</p>
            </div>
            <div class="grid gap-3 sm:grid-cols-2">
                <MyFormGroup v-for="field in FIELDS" :key="field.key" :label="field.label">
                    <MyInput v-model="form[field.key]" />
                </MyFormGroup>
            </div>
            <p v-if="errorMessage" class="text-sm text-acent-500">{{ errorMessage }}</p>
            <div class="flex justify-end gap-3">
                <UButton label="取消" color="gray" variant="outline" :disabled="saving" @click="requestClose" />
                <UButton label="儲存" color="primary" :loading="saving" @click="submit" />
            </div>
        </div>
    </FormModal>
</template>

<script setup lang="ts">
import useShopAPI from "~/composables/api/useShopAPI"
import { EMPTY_CONTACT_INFO, normalizeContactInfo, validateContactInfo } from "~/utils/shopContactInfo"
import type { ShopContactInfo } from "~/types/shop"

const FIELDS: { key: keyof ShopContactInfo, label: string }[] = [
    { key: 'lineId', label: 'LINE ID' },
    { key: 'email', label: 'Email' },
    { key: 'phone', label: '電話' },
]

const isOpen = defineModel<boolean>({ default: false })

const { getContactInfo, updateContactInfo } = useShopAPI()
const { sendToast } = useMyToast()

const form = ref<ShopContactInfo>({ ...EMPTY_CONTACT_INFO })
const saving = ref(false)
const errorMessage = ref('')

//有修改時點外面不會關閉，改為確認是否放棄（FormModal）
const { isDirty, markClean } = useFormDirty(() => form.value)
watch(isOpen, async (open) => {
    if (!open) return
    errorMessage.value = ''
    form.value = normalizeContactInfo(await getContactInfo())
    markClean()
}, { immediate: true })

async function submit() {
    errorMessage.value = validateContactInfo(form.value) ?? ''
    if (errorMessage.value) return
    saving.value = true
    const saved = await updateContactInfo(normalizeContactInfo(form.value))
    saving.value = false
    if (!saved) return
    sendToast({ title: '已儲存聯絡資訊', color: 'green', icon: 'i-heroicons-information-circle' })
    isOpen.value = false
}
</script>
