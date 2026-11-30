<template>
    <UModal v-model="isOpen">
        <div class="space-y-4 p-4">
            <h2 class="text-lg font-bold">{{ title }}</h2>
            <div v-if="!user" class="space-y-4 text-sm">
                <p class="text-steel-500">請先登入才能查看賣家的聯絡資訊。</p>
                <div class="flex justify-end gap-3">
                    <UButton label="取消" color="gray" variant="outline" @click="isOpen = false" />
                    <UButton to="/login" label="前往登入" color="primary" />
                </div>
            </div>
            <div v-else-if="loading" class="py-6 text-center text-sm text-steel-500">讀取中…</div>
            <template v-else-if="info">
                <template v-if="contactRows.length">
                    <p class="text-sm">{{ intro }}</p>
                    <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                        <template v-for="row in contactRows" :key="row.label">
                            <dt class="text-steel-500">{{ row.label }}</dt>
                            <dd class="flex min-w-0 items-center gap-2 font-medium">
                                <a v-if="row.href" :href="row.href" class="break-all text-main-500 underline">{{ row.value }}</a>
                                <span v-else class="break-all">{{ row.value }}</span>
                                <UButton size="2xs" color="primary" variant="soft" icon="i-heroicons-clipboard-document" label="複製" @click="copy(row.value)" />
                            </dd>
                        </template>
                    </dl>
                </template>
                <p v-else class="text-sm text-steel-500">賣家目前沒有提供聯絡方式，請稍後再試。</p>
                <section class="max-h-[40vh] overflow-y-auto border-t border-steel-500/30 pt-3">
                    <h3 class="mb-2 text-sm font-bold">交易安全與防詐</h3>
                    <ShopAntiFraudNotice />
                </section>
                <div class="flex justify-end">
                    <UButton label="關閉" color="gray" variant="outline" @click="isOpen = false" />
                </div>
            </template>
        </div>
    </UModal>
</template>

<script setup lang="ts">
import useShopAPI from "~/composables/api/useShopAPI"
import type { ShopContactInfo } from "~/types/shop"

// 聯絡賣家彈窗（商品頁轉帳匯款、展示頁詢問販售共用）：打開時才抓聯絡資訊（需登入，不寫進 SSR HTML），附防詐聲明
const props = defineProps<{
    title: string
    intro: string //列出聯絡方式前的說明文字，依使用情境不同
}>()
const isOpen = defineModel<boolean>({ default: false })

const { user } = useUser()
const { getContactInfo } = useShopAPI()
const { sendToast } = useMyToast()

const loading = ref(false)
const info = ref<ShopContactInfo | null>(null)

watch(isOpen, async (open) => {
    if (!open || !user.value || info.value) return
    loading.value = true
    info.value = await getContactInfo()
    loading.value = false
    //讀取失敗時錯誤訊息由 API 層 toast
    if (!info.value) isOpen.value = false
})

const contactRows = computed(() => {
    if (!info.value) return []
    return [
        { label: 'LINE ID', value: info.value.lineId, href: '' },
        { label: 'Email', value: info.value.email, href: `mailto:${info.value.email}` },
        { label: '電話', value: info.value.phone, href: `tel:${info.value.phone.replace(/[^\d+]/g, '')}` },
    ].filter(row => row.value)
})

async function copy(text: string) {
    try {
        await navigator.clipboard.writeText(text)
        sendToast({ title: '已複製', description: text, color: 'green', icon: 'i-heroicons-clipboard-document-check' })
    } catch {
        sendToast({ title: '複製失敗，請手動選取', color: 'red', icon: 'i-heroicons-exclamation-circle' })
    }
}
</script>
