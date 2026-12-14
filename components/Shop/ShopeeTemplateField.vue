<template>
    <section class="space-y-2">
        <h3 class="text-sm font-medium">蝦皮範本</h3>
        <p class="text-xs text-steel-500">
            從蝦皮賣家中心「我的商品 &gt; 批次工具 &gt; 新增商品」下載空白範本（.xlsx），選擇後會檢查格式並直接儲存，之後匯出不用再選。若下載的是 .xls，請先用 Excel 另存成 .xlsx。
        </p>
        <p v-if="!loaded" class="text-sm text-steel-500">讀取中…</p>
        <p v-else-if="loadFailed" class="flex flex-wrap items-center gap-2 text-sm text-acent-600">
            範本讀取失敗
            <UButton size="xs" label="重試" color="primary" variant="link" :padded="false" @click="loadInfo" />
        </p>
        <div v-else-if="info" class="flex flex-wrap items-center gap-2 text-sm">
            <UIcon name="i-heroicons-document-check" class="h-5 w-5 shrink-0 text-olive-600" />
            <TruncateText :text="describeShopeeTemplate(info)" class="min-w-0 flex-1" />
            <UButton size="xs" label="刪除" color="red" variant="ghost" :disabled="busy" @click="showDeleteConfirm = true" />
        </div>
        <p v-else class="text-sm text-acent-600">尚未儲存範本，匯出前請先選擇</p>
        <input
            ref="fileInput"
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            class="block w-full text-sm file:mr-3 file:rounded file:border-0 file:bg-main-600 file:px-3 file:py-1.5 file:text-white"
            :aria-label="info ? '更換蝦皮範本' : '選擇蝦皮範本'"
            :disabled="busy"
            @change="onFileChange"
        >
        <p v-if="saving" class="text-sm text-steel-500">檢查並儲存中…</p>
        <p v-if="errorMessage" class="text-sm text-acent-500" role="alert">{{ errorMessage }}</p>
        <ConfirmModal
            v-model="showDeleteConfirm"
            title="刪除蝦皮範本"
            description="刪除後要匯出蝦皮 Excel 前，需重新選擇範本。"
            confirm-label="刪除"
            danger
            :loading="deleting"
            @confirm="confirmDelete"
        />
    </section>
</template>

<script setup lang="ts">
import useShopAPI from "~/composables/api/useShopAPI"
import type { ShopeeExportTemplateInfo } from "~/types/shop"
import { bytesToBase64 } from "~/utils/base64"
import { describeShopeeTemplate, validateShopeeTemplateFile } from "~/utils/shopeeTemplateFile"
import { validateShopeeTemplate } from "~/utils/shopeeWorkbook"

// 蝦皮匯出設定彈窗裡的範本欄位：選檔後立即檢查並儲存（與彈窗的「儲存」按鈕無關），可刪除
// 範本含賣場 ID，只存在資料庫、讀寫限 owner，不放 R2
const { getShopeeExportTemplateInfo, updateShopeeExportTemplate, deleteShopeeExportTemplate } = useShopAPI()
const { sendToast } = useMyToast()

const info = ref<ShopeeExportTemplateInfo | null>(null)
const loaded = ref(false)
const saving = ref(false)
const deleting = ref(false)
const showDeleteConfirm = ref(false)
const errorMessage = ref('')
const fileInput = ref<HTMLInputElement | null>(null)
const busy = computed(() => saving.value || deleting.value)

//讀取失敗（loadFailed）與沒有範本（info 為 null）分開顯示，避免誤以為範本不見而重新上傳
const loadFailed = ref(false)
async function loadInfo() {
    loaded.value = false
    const result = await getShopeeExportTemplateInfo()
    info.value = result?.template ?? null
    loadFailed.value = !result
    loaded.value = true
}
onMounted(loadInfo)

async function onFileChange(event: Event) {
    errorMessage.value = ''
    const file = (event.target as HTMLInputElement).files?.[0]
    if (!file) return
    saving.value = true
    let saved: ShopeeExportTemplateInfo | null = null
    try {
        const template = await file.arrayBuffer()
        errorMessage.value = validateShopeeTemplateFile(file.name, new Uint8Array(template)) ?? await validateShopeeTemplate(template) ?? ''
        if (!errorMessage.value) saved = await updateShopeeExportTemplate({ fileName: file.name, data: bytesToBase64(template) })
    }
    catch {
        errorMessage.value = '無法讀取範本，請重新整理頁面後再試一次'
    }
    finally {
        saving.value = false
        if (fileInput.value) fileInput.value.value = ''
    }
    if (!saved) return
    info.value = saved
    sendToast({ title: '已儲存蝦皮範本', color: 'green', icon: 'i-heroicons-information-circle' })
}

async function confirmDelete() {
    deleting.value = true
    const ok = await deleteShopeeExportTemplate()
    deleting.value = false
    if (!ok) return
    info.value = null
    showDeleteConfirm.value = false
    sendToast({ title: '已刪除蝦皮範本', color: 'green', icon: 'i-heroicons-information-circle' })
}
</script>
