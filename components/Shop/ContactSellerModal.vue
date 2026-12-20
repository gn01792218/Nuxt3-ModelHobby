<template>
    <UModal v-model="isOpen">
        <div class="space-y-4 p-4">
            <h2 class="text-lg font-bold">{{ title }}</h2>
            <div v-if="!user" class="space-y-4 text-sm">
                <div class="space-y-2 text-steel-500">
                    <p>登入後就能查看賣家的聯絡方式，登入完會自動回到這一頁。</p>
                    <p>為什麼要登入？賣家聯絡方式只提供給登入會員，避免被他人大量抓取、冒充賣家要求匯款（三角詐騙）；匯款帳號也只會由賣家在你聯絡後私下提供。</p>
                </div>
                <div class="border-t border-steel-500/30 pt-3">
                    <button
                        type="button"
                        class="flex w-full items-center justify-between text-left text-sm font-bold"
                        :aria-expanded="showAntiFraud"
                        @click="showAntiFraud = !showAntiFraud"
                    >
                        交易安全與防詐說明
                        <UIcon name="i-heroicons-chevron-down" class="transition-transform motion-reduce:transition-none" :class="showAntiFraud ? 'rotate-180' : ''" />
                    </button>
                    <CollapseSection :open="showAntiFraud">
                        <div class="max-h-[40vh] overflow-y-auto pt-2">
                            <ShopAntiFraudNotice />
                        </div>
                    </CollapseSection>
                </div>
                <div class="flex justify-end gap-3">
                    <UButton label="取消" color="gray" variant="outline" @click="isOpen = false" />
                    <UButton :to="getLoginRoute(route.fullPath)" label="前往登入" color="primary" />
                </div>
            </div>
            <div v-else-if="loading" class="py-6 text-center text-sm text-steel-500">讀取中…</div>
            <template v-else-if="info">
                <template v-if="contactRows.length">
                    <p class="text-sm">{{ intro }}</p>
                    <section v-if="message" class="space-y-2">
                        <div class="flex items-center justify-between gap-2">
                            <h3 class="text-sm font-bold">聯絡訊息</h3>
                            <UButton size="xs" color="primary" icon="i-heroicons-clipboard-document" label="複製訊息" @click="copy(message, '聯絡訊息')" />
                        </div>
                        <p class="whitespace-pre-wrap break-words rounded-md bg-steel-500/10 p-3 text-sm ring-1 ring-steel-500/30">{{ message }}</p>
                        <p v-if="message.includes('\n數量：\n')" class="text-xs text-steel-500">複製後貼給賣家，記得補上想買的數量。</p>
                        <p v-else class="text-xs text-steel-500">複製後貼給賣家即可。</p>
                    </section>
                    <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                        <template v-for="row in contactRows" :key="row.label">
                            <dt class="text-steel-500">{{ row.label }}</dt>
                            <dd class="flex min-w-0 items-center gap-2 font-medium">
                                <a v-if="row.href" :href="row.href" class="break-all text-main-500 underline">{{ row.value }}</a>
                                <span v-else class="break-all">{{ row.value }}</span>
                                <UButton size="2xs" color="primary" variant="soft" icon="i-heroicons-clipboard-document" label="複製" @click="copy(row.value, row.value)" />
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

// 聯絡賣家彈窗（商品頁聯絡購買、展示頁詢問販售共用）：打開時才抓聯絡資訊（需登入，不寫進 SSR HTML），附防詐聲明；未登入時說明登入理由，前往登入帶上目前頁面供登入後跳回
// 帶入的聯絡訊息唯讀顯示並可複製，Email 連結同時預填主旨與內文
const props = defineProps<{
    title: string
    intro: string //列出聯絡方式前的說明文字，依使用情境不同
    buildMessage?: (info: ShopContactInfo, pageUrl: string) => string //組出要帶入的聯絡訊息，pageUrl 為目前頁面網址
}>()
const isOpen = defineModel<boolean>({ default: false })

const { user } = useUser()
const route = useRoute()
const showAntiFraud = ref(false)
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

const requestUrl = useRequestURL()
const message = computed(() => {
    if (!info.value || !props.buildMessage) return ''
    return props.buildMessage(info.value, toAbsoluteUrl(requestUrl.origin, route.path))
})

const contactRows = computed(() => {
    if (!info.value) return []
    const mailQuery = message.value
        ? `?subject=${encodeURIComponent(props.title)}&body=${encodeURIComponent(message.value)}`
        : ''
    return [
        { label: 'LINE ID', value: info.value.lineId, href: '' },
        { label: 'Email', value: info.value.email, href: `mailto:${info.value.email}${mailQuery}` },
        { label: '電話', value: info.value.phone, href: `tel:${info.value.phone.replace(/[^\d+]/g, '')}` },
    ].filter(row => row.value)
})

//label：成功提示顯示的說明（長訊息不整段塞進提示）
async function copy(text: string, label: string) {
    try {
        await navigator.clipboard.writeText(text)
        sendToast({ title: '已複製', description: label, color: 'green', icon: 'i-heroicons-clipboard-document-check' })
    } catch {
        sendToast({ title: '複製失敗，請手動選取', color: 'red', icon: 'i-heroicons-exclamation-circle' })
    }
}
</script>
