<template>
    <UModal v-model="isOpen" :prevent-close="exporting" :ui="{ width: 'sm:max-w-2xl' }">
        <div class="space-y-4 p-4">
            <div>
                <h2 class="text-lg font-bold">匯出蝦皮批次上架 Excel（{{ listings.length }} 筆）</h2>
                <p class="mt-1 text-sm text-steel-500">
                    請先到蝦皮賣家中心「我的商品 &gt; 批次工具 &gt; 新增商品」下載範本（.xlsx），選擇後會在瀏覽器裡直接填好商品資料讓你下載，範本不會上傳到本站。
                </p>
            </div>

            <section class="space-y-1 rounded-md p-3 text-sm ring-1 ring-steel-300">
                <p>分類代碼：{{ setting.categoryId || '不填（由蝦皮推薦）' }}</p>
                <p>開啟的物流：{{ setting.channels.join('、') || '尚未設定' }}</p>
                <p>蝦皮售價：有手填的用手填價，其餘{{ describePriceRule(setting.priceRule) }}</p>
                <UButton size="xs" label="修改蝦皮匯出設定" color="primary" variant="link" :padded="false" @click="emit('open-setting')" />
            </section>

            <MyFormGroup label="蝦皮範本">
                <input
                    ref="fileInput"
                    type="file"
                    accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                    class="block w-full text-sm file:mr-3 file:rounded file:border-0 file:bg-main-600 file:px-3 file:py-1.5 file:text-white"
                    aria-label="選擇蝦皮範本"
                    :disabled="exporting"
                    @change="onFileChange"
                >
                <p class="mt-1 text-xs text-steel-500">若下載的是 .xls，請先用 Excel 另存成 .xlsx。請選空白範本，不要選已經匯出過的檔案。</p>
            </MyFormGroup>

            <p class="text-sm font-medium">可匯出 {{ plan.rows.length }} 筆<template v-if="plan.skipped.length">，略過 {{ plan.skipped.length }} 筆</template></p>
            <ShopShopeeExportIssueList v-if="plan.skipped.length" title="不會匯出" color="acent" :issues="plan.skipped" />
            <ShopShopeeExportIssueList v-if="plan.warnings.length" title="會匯出，但請上傳後到蝦皮確認" color="earth" :issues="plan.warnings" />
            <p class="text-xs text-steel-500">重量、尺寸、規格等其他欄位不會填，需要時請上傳後到蝦皮「尚未刊登」補上。</p>

            <p v-if="errorMessage" class="text-sm text-acent-500" role="alert">{{ errorMessage }}</p>
            <div class="flex justify-end gap-3">
                <UButton label="取消" color="gray" variant="outline" :disabled="exporting" @click="isOpen = false" />
                <UButton
                    :label="`下載 Excel（${plan.rows.length} 筆）`"
                    icon="i-heroicons-arrow-down-tray"
                    color="primary"
                    :loading="exporting"
                    :disabled="!template || !plan.rows.length || !settingLoaded"
                    @click="download"
                />
            </div>
        </div>
    </UModal>
</template>

<script setup lang="ts">
import useShopAPI from "~/composables/api/useShopAPI"
import type { Listing, ShopeeExportSetting } from "~/types/shop"
import { buildShopeeExportPlan, normalizeShopeeExportSetting } from "~/utils/shopeeExport"
import { fillShopeeTemplate } from "~/utils/shopeeWorkbook"

// 「修改蝦皮匯出設定」由父層先關掉這個彈窗再開設定彈窗（避免兩個彈窗疊在一起），設定關閉後重新打開時會重新讀取設定
const props = defineProps<{
    listings: Listing[]
}>()
const emit = defineEmits<{
    'open-setting': []
}>()
const isOpen = defineModel<boolean>({ default: false })

const { getShopeeExportSetting } = useShopAPI()
const { setSetting } = useShopeeExportSetting()
const { getModelFinishImagePublicUrl } = useMyModelImg()
const { sendToast } = useMyToast()

const setting = ref<ShopeeExportSetting>({ categoryId: '', channels: [], priceRule: null })
const settingLoaded = ref(false)
const template = ref<ArrayBuffer | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
const exporting = ref(false)
const errorMessage = ref('')

//商品實拍照與完成照都存在完成資訊 bucket，轉成公開網址給蝦皮下載
const plan = computed(() => buildShopeeExportPlan(props.listings, setting.value, getModelFinishImagePublicUrl))

async function loadSetting() {
    settingLoaded.value = false
    const saved = await getShopeeExportSetting()
    if (!saved) return
    setting.value = normalizeShopeeExportSetting(saved)
    setSetting(saved)
    settingLoaded.value = true
}
watch(isOpen, (open) => {
    if (!open) return
    errorMessage.value = ''
    template.value = null
    if (fileInput.value) fileInput.value.value = ''
    loadSetting()
}, { immediate: true })

async function onFileChange(event: Event) {
    errorMessage.value = ''
    const file = (event.target as HTMLInputElement).files?.[0]
    template.value = file ? await file.arrayBuffer() : null
}

async function download() {
    if (!template.value) return
    errorMessage.value = ''
    exporting.value = true
    const result = await fillShopeeTemplate(template.value, plan.value.rows, setting.value.channels)
        .catch(() => '匯出失敗，請確認範本檔案後再試一次')
    exporting.value = false
    if (typeof result === 'string') {
        errorMessage.value = result
        return
    }
    const url = URL.createObjectURL(result)
    const link = document.createElement('a')
    link.href = url
    link.download = `shopee_upload_${new Date().toISOString().slice(0, 10)}.xlsx`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    sendToast({ title: `已匯出 ${plan.value.rows.length} 筆`, description: '到蝦皮賣家中心「批次工具 > 新增商品」上傳這個檔案', color: 'green', icon: 'i-heroicons-information-circle' })
}
</script>
