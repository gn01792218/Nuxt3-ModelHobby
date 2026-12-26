<template>
    <div class="rounded-xl bg-main-950/60 p-4 ring-1 ring-main-400/40">
        <p class="mb-3 font-bold text-steel-50">匯款資訊</p>
        <dl class="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-2 text-sm">
            <template v-for="row in rows" :key="row.label">
                <dt class="text-steel-300">{{ row.label }}</dt>
                <dd class="break-all font-bold text-steel-50">{{ row.value }}</dd>
                <UButton v-if="row.copy" size="xs" color="gray" variant="ghost" class="text-steel-200 hover:bg-steel-700/50 hover:text-steel-50 dark:text-steel-200 dark:hover:bg-steel-700/50" icon="i-heroicons-clipboard-document" :aria-label="`複製${row.label}`" @click="copy(row.copy)" />
                <span v-else />
            </template>
        </dl>
        <p v-if="deadline" class="mt-3 text-sm text-acent-300">請於 {{ formatOrderTime(deadline) }} 前完成匯款並回報，逾期訂單自動取消。</p>
        <p class="mt-1 text-xs text-steel-300">轉帳手續費由買家負擔；請勿相信任何要求您改匯到其他帳戶的訊息，帳號以本頁為準。</p>
    </div>
</template>

<script setup lang="ts">
import type { ShopPaymentInfo } from "~/types/order"

// 待匯款訂單的收款帳號（只在下單者本人的訂單頁顯示），帳號與金額可複製；站長設定收款帳號時也用來預覽買家看到的樣子
const props = defineProps<{
    info: ShopPaymentInfo
    amount?: number //不傳時不顯示應匯金額（例如站長設定時的預覽）
    deadline?: string | null
}>()
const { sendToast } = useMyToast()
const rows = computed(() => [
    { label: '銀行', value: `${props.info.bankCode} ${props.info.bankName}`, copy: props.info.bankCode },
    { label: '帳號', value: props.info.accountNo, copy: props.info.accountNo },
    { label: '戶名', value: props.info.accountName, copy: '' },
    ...(props.amount === undefined ? [] : [{ label: '應匯金額', value: `NT$ ${props.amount.toLocaleString('en-US')}`, copy: String(props.amount) }]),
])
async function copy(text: string) {
    try {
        await navigator.clipboard.writeText(text)
        sendToast({ id: 'payment-copied', title: '已複製', color: 'green', icon: 'i-heroicons-clipboard-document-check' })
    }
    catch {
        sendToast({ title: '無法複製，請手動選取', color: 'amber', icon: 'i-heroicons-exclamation-triangle' })
    }
}
</script>
