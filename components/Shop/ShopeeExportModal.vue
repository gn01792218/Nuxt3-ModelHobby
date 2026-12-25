<template>
    <UModal v-model="isOpen" :prevent-close="exporting" :ui="{ width: 'w-full sm:max-w-2xl' }" aria-label="匯出蝦皮批次上架 Excel">
        <ModalLayout
            :title="`匯出蝦皮批次上架 Excel（${listings.length} 筆）`"
            description="用「蝦皮匯出設定」儲存的範本，在瀏覽器裡填好商品資料讓你下載。"
            icon="i-heroicons-arrow-down-tray"
            :error="errorMessage"
            :busy="exporting"
            @close="isOpen = false"
        >
            <section class="space-y-1 rounded-lg bg-steel-50 p-4 text-sm ring-1 ring-steel-200 dark:bg-steel-900 dark:ring-steel-700">
                <p v-if="!templateLoaded">範本：讀取中…</p>
                <p v-else-if="templateFailed" class="flex flex-wrap items-center gap-2 text-acent-600 dark:text-acent-300">
                    範本讀取失敗
                    <UButton size="xs" label="重試" color="primary" variant="link" :padded="false" @click="loadTemplate" />
                </p>
                <p v-else-if="template" class="flex min-w-0 gap-1">範本：<TruncateText :text="describeShopeeTemplate(template)" class="min-w-0" /></p>
                <p v-else class="font-medium text-acent-600 dark:text-acent-300">尚未儲存蝦皮範本，請先到「蝦皮匯出設定」選擇範本</p>
                <p>分類代碼：{{ setting.categoryId || '不填（由蝦皮推薦）' }}</p>
                <p>開啟的物流：{{ setting.channels.join('、') || '尚未設定' }}</p>
                <p>蝦皮售價：有手填的用手填價，其餘{{ describePriceRule(setting.priceRule) }}</p>
                <UButton size="xs" :label="templateLoaded && !templateFailed && !template ? '前往蝦皮匯出設定選擇範本' : '修改蝦皮匯出設定'" color="primary" variant="link" :padded="false" @click="emit('open-setting')" />
            </section>

            <p class="text-sm font-medium">可匯出 {{ plan.rows.length }} 筆<template v-if="plan.skipped.length">，略過 {{ plan.skipped.length }} 筆</template></p>
            <ShopShopeeExportIssueList v-if="plan.skipped.length" title="不會匯出" color="acent" :issues="plan.skipped" />
            <ShopShopeeExportIssueList v-if="plan.warnings.length" title="會匯出，但請上傳後到蝦皮確認" color="earth" :issues="plan.warnings" />
            <p class="text-xs text-steel-600 dark:text-steel-300">重量、尺寸、規格等其他欄位不會填，需要時請上傳後到蝦皮「尚未刊登」補上。</p>

            <template #footer>
                <UButton label="取消" color="gray" variant="outline" :disabled="exporting" @click="isOpen = false" />
                <UButton
                    :label="`下載 Excel（${plan.rows.length} 筆）`"
                    icon="i-heroicons-arrow-down-tray"
                    color="primary"
                    :loading="exporting"
                    :disabled="!template || !plan.rows.length || !settingLoaded"
                    @click="download"
                />
            </template>
        </ModalLayout>
    </UModal>
</template>

<script setup lang="ts">
import useShopAPI from "~/composables/api/useShopAPI"
import type { Listing, ShopeeExportSetting, ShopeeExportTemplateFile, ShopeeExportTemplateInfo } from "~/types/shop"
import { base64ToBytes } from "~/utils/base64"
import { buildShopeeExportPlan, normalizeShopeeExportSetting } from "~/utils/shopeeExport"
import { describeShopeeTemplate } from "~/utils/shopeeTemplateFile"
import { fillShopeeTemplate } from "~/utils/shopeeWorkbook"

// 「修改蝦皮匯出設定」由父層先關掉這個彈窗再開設定彈窗（避免兩個彈窗疊在一起），設定關閉後重新打開時會重新讀取設定
const props = defineProps<{
    listings: Listing[]
}>()
const emit = defineEmits<{
    'open-setting': []
}>()
const isOpen = defineModel<boolean>({ default: false })

const { getShopeeExportSetting, getShopeeExportTemplateInfo, getShopeeExportTemplateFile } = useShopAPI()
const { setSetting } = useShopeeExportSetting()
const { getModelFinishImagePublicUrl, getModelMainImagePublicUrl } = useMyModelImg()
const { sendToast } = useMyToast()

const setting = ref<ShopeeExportSetting>({ categoryId: '', channels: [], priceRule: null })
const settingLoaded = ref(false)
//開啟時只讀檔名與儲存時間，按下載才讀檔案內容；templateFailed 為讀取失敗（不是沒有範本）
const template = ref<ShopeeExportTemplateInfo | null>(null)
const templateLoaded = ref(false)
const templateFailed = ref(false)
const exporting = ref(false)
const errorMessage = ref('')

//商品實拍照與完成照存在完成資訊 bucket、模型主圖存在主圖 bucket，轉成公開網址給蝦皮下載
const plan = computed(() => buildShopeeExportPlan(props.listings, setting.value, {
    finishImage: getModelFinishImagePublicUrl,
    mainImage: getModelMainImagePublicUrl,
}))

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
    loadSetting()
    loadTemplate()
}, { immediate: true })

async function loadTemplate() {
    templateLoaded.value = false
    templateFailed.value = false
    const result = await getShopeeExportTemplateInfo()
    template.value = result?.template ?? null
    templateFailed.value = !result
    templateLoaded.value = true
}

//檔案請求失敗時 fetchApiBase 已跳錯誤通知，回傳 null 不再重複提示
function readTemplateFile(file: ShopeeExportTemplateFile): ArrayBuffer | string {
    const bytes = base64ToBytes(file.data)
    if (!bytes) return '讀取範本失敗，請到「蝦皮匯出設定」重新選擇範本'
    return bytes.buffer as ArrayBuffer
}

async function download() {
    if (!template.value) return
    errorMessage.value = ''
    exporting.value = true
    const file = await getShopeeExportTemplateFile()
    const buffer = file ? readTemplateFile(file) : null
    const result = typeof buffer === 'string' || buffer === null
        ? buffer
        : await fillShopeeTemplate(buffer, plan.value.rows, setting.value.channels).catch(() => '匯出失敗，請確認範本檔案後再試一次')
    exporting.value = false
    if (result === null) return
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
