<template>
    <div>
        <p class="text-sm text-steel-300">
            購物車開放前，買家可使用<button type="button" class="mx-0.5 font-bold text-main-300 underline underline-offset-2 hover:text-main-200" @click="open">轉帳匯款</button>方式購買
        </p>
        <UModal v-model="isOpen">
            <div class="space-y-4 p-4">
                <h2 class="text-lg font-bold">轉帳匯款購買</h2>
                <div v-if="!user" class="space-y-4 text-sm">
                    <p class="text-steel-500">請先登入才能查看賣家的聯絡資訊。</p>
                    <div class="flex justify-end gap-3">
                        <UButton label="取消" color="gray" variant="outline" @click="isOpen = false" />
                        <UButton to="/login" label="前往登入" color="primary" />
                    </div>
                </div>
                <div v-else-if="loading" class="py-6 text-center text-sm text-steel-500">讀取中…</div>
                <template v-else-if="info">
                    <p class="text-sm">請透過以下方式聯絡賣家，告知想購買的商品與取貨方式，賣家確認後會私下提供匯款帳號。</p>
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
    </div>
</template>

<script setup lang="ts">
import useShopAPI from "~/composables/api/useShopAPI"
import type { ShopContactInfo } from "~/types/shop"

// 商品頁購物車按鈕下方的轉帳匯款提示：點擊才抓賣家聯絡資訊（需登入），不寫進 SSR HTML；匯款帳號由賣家私下提供
const { user } = useUser()
const { getContactInfo } = useShopAPI()
const { sendToast } = useMyToast()

const isOpen = ref(false)
const loading = ref(false)
const info = ref<ShopContactInfo | null>(null)

async function open() {
    isOpen.value = true
    if (!user.value || info.value) return
    loading.value = true
    info.value = await getContactInfo()
    loading.value = false
    if (!info.value) isOpen.value = false
}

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
