<template>
    <FormModal v-slot="{ requestClose }" v-model="isOpen" :busy="saving" :dirty="isDirty">
        <div class="space-y-4 p-4">
            <div>
                <h2 class="text-lg font-bold">聯絡資訊</h2>
                <p class="mt-1 text-sm text-steel-500">登入的買家可在商品頁按「聯絡購買」查看這些聯絡方式，聯絡後由你私下提供匯款帳號；至少填一種聯絡方式商品頁才會顯示「聯絡購買」按鈕，全部留空即清除設定。</p>
            </div>
            <div class="grid gap-3 sm:grid-cols-2">
                <MyFormGroup v-for="field in FIELDS" :key="field.key" :label="field.label">
                    <MyInput v-model="form[field.key]" />
                </MyFormGroup>
            </div>
            <MyFormGroup label="聯絡購買訊息開頭" :hint="`${form.buyMessage.length}/${BUY_MESSAGE_MAX_LENGTH}`">
                <UTextarea v-model="form.buyMessage" :rows="2" autoresize :maxlength="BUY_MESSAGE_MAX_LENGTH" :placeholder="DEFAULT_BUY_MESSAGE" />
            </MyFormGroup>
            <p class="-mt-2 text-xs text-steel-500">買家按「聯絡購買」時會看到一段可複製的訊息：開頭用這裡的文字（留空用「{{ DEFAULT_BUY_MESSAGE }}」），後面自動接上商品名稱、售價、品牌、商品貨號、商品頁網址，以及「數量：」「取貨方式：面交」。</p>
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
