<template>
    <FormModal v-slot="{ requestClose }" v-model="isOpen" :busy="saving" :dirty="isDirty">
        <div class="space-y-4 p-4">
            <div>
                <h2 class="text-lg font-bold">蝦皮匯出設定</h2>
                <p class="mt-1 text-sm text-steel-500">匯出蝦皮批次上架 Excel 時，所有商品共用這裡的範本、分類、物流與加價規則，個別商品可上傳後到蝦皮「尚未刊登」調整。</p>
            </div>
            <MyFormGroup label="蝦皮售價加價規則（四捨五入到整數）">
                <div class="flex flex-wrap items-center gap-2">
                    <MySelect v-model="ruleMode" :options="ruleModeOptions" option-attribute="label" value-attribute="value" aria-label="加價方式" />
                    <MyInput
                        v-if="ruleMode"
                        v-model="ruleValue"
                        type="number"
                        class="w-28"
                        :placeholder="ruleMode === PriceRuleMode.倍率 ? '例如 1.1' : '例如 100'"
                        aria-label="加價數值"
                    />
                </div>
                <p class="mt-1 text-xs text-steel-500">
                    商品沒有手填蝦皮售價時套用，用來吸收蝦皮成交手續費、金流費等成本；有勾「同時掛蝦皮」且蝦皮售價較高的商品，前台會顯示比價。
                    <template v-if="previewRule">例如本站 NT$ 1,000 → 蝦皮 NT$ {{ (applyPriceRule(1000, previewRule) ?? 1000).toLocaleString('en-US') }}</template>
                </p>
            </MyFormGroup>
            <MyFormGroup label="分類代碼（留空讓蝦皮推薦分類）">
                <MyInput v-model="form.categoryId" inputmode="numeric" :placeholder="`例如 ${SHOPEE_DEFAULT_SETTING.categoryId}`" />
                <p class="mt-1 text-xs text-steel-500">預設 {{ SHOPEE_DEFAULT_SETTING.categoryId }}（愛好與收藏品/收藏品/組裝模型），其他代碼可在蝦皮範本的「較長備貨天數範圍」工作表查到。</p>
            </MyFormGroup>
            <fieldset>
                <legend class="mb-2 text-sm font-medium">預設開啟的物流（至少一種）</legend>
                <div class="flex flex-wrap gap-4">
                    <UCheckbox v-for="channel in SHOPEE_CHANNELS" :key="channel" v-model="form.channels" :value="channel" :label="channel" />
                </div>
            </fieldset>
            <ShopShopeeTemplateField class="border-t border-steel-200 pt-4" />
            <p v-if="errorMessage" class="text-sm text-acent-500" role="alert">{{ errorMessage }}</p>
            <div class="flex justify-end gap-3">
                <UButton label="取消" color="gray" variant="outline" :disabled="saving" @click="requestClose" />
                <UButton label="儲存" color="primary" :loading="saving" @click="submit" />
            </div>
        </div>
    </FormModal>
</template>

<script setup lang="ts">
import useShopAPI from "~/composables/api/useShopAPI"
import { PriceRuleMode, type ShopeeExportSetting } from "~/types/shop"
import { SHOPEE_CHANNELS, SHOPEE_DEFAULT_SETTING, normalizeShopeeExportSetting, validateShopeeExportSetting } from "~/utils/shopeeExport"

const isOpen = defineModel<boolean>({ default: false })

const { getShopeeExportSetting, updateShopeeExportSetting } = useShopAPI()
const { setSetting } = useShopeeExportSetting()
const { sendToast } = useMyToast()

const form = ref<ShopeeExportSetting>(normalizeShopeeExportSetting())
const saving = ref(false)
const errorMessage = ref('')

//加價規則：mode 空字串代表不加價；數值保留輸入字串，存檔時才轉換檢查
const ruleModeOptions = [
    { value: '', label: '不加價' },
    { value: PriceRuleMode.倍率, label: '本站售價 × 倍率' },
    { value: PriceRuleMode.加固定金額, label: '本站售價 + 固定金額' },
]
const ruleMode = ref<PriceRuleMode | ''>('')
const ruleValue = ref<number | string>('')
const previewRule = computed(() => {
    const rule = normalizePlatformPriceRule(ruleMode.value, ruleValue.value)
    return rule && !validatePlatformPriceRule(rule) ? rule : null
})

//有修改時點外面不會關閉，改為確認是否放棄（FormModal）
const { isDirty, markClean } = useFormDirty(() => [form.value, ruleMode.value, ruleValue.value])
watch(isOpen, async (open) => {
    if (!open) return
    errorMessage.value = ''
    form.value = normalizeShopeeExportSetting(await getShopeeExportSetting())
    ruleMode.value = form.value.priceRule?.mode ?? ''
    ruleValue.value = form.value.priceRule?.value ?? ''
    markClean()
}, { immediate: true })

async function submit() {
    const priceRule = normalizePlatformPriceRule(ruleMode.value, ruleValue.value)
    if (ruleMode.value && !priceRule) {
        errorMessage.value = '請輸入加價數值，或選擇不加價'
        return
    }
    const setting = normalizeShopeeExportSetting({ ...form.value, priceRule })
    errorMessage.value = validateShopeeExportSetting(setting) ?? ''
    if (errorMessage.value) return
    saving.value = true
    const saved = await updateShopeeExportSetting(setting)
    saving.value = false
    if (!saved) return
    setSetting(saved)
    sendToast({ title: '已儲存蝦皮匯出設定', color: 'green', icon: 'i-heroicons-information-circle' })
    isOpen.value = false
}
</script>
