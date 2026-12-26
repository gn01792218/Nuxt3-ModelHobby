<template>
    <UModal v-model="isOpen" :prevent-close="busy" :ui="{ width: 'w-full sm:max-w-2xl' }" aria-label="收款帳號">
        <ModalLayout
            title="收款帳號"
            :description="`可存多組帳號（最多 ${PAYMENT_ACCOUNT_LIMIT} 組），同時只有一組「使用中」。買家下單後，只有在自己待匯款的訂單頁與通知信看得到使用中那組；沒有使用中的帳號時結帳會暫停。`"
            icon="i-heroicons-building-library"
            :busy="busy"
            @close="isOpen = false"
        >
            <template #actions>
                <UButton icon="i-heroicons-plus" label="新增" color="primary" aria-label="新增收款帳號" :disabled="!setting || isFull" @click="openEditor(null)" />
            </template>

            <p v-if="!setting" class="py-6 text-center text-sm text-steel-600 dark:text-steel-300">{{ loadFailed ? '載入失敗，請關閉後再試一次' : '載入中…' }}</p>
            <template v-else>
                <p v-if="!activeAccount" class="rounded-lg bg-acent-50 p-3 text-sm font-bold text-acent-700 ring-1 ring-acent-200 dark:bg-acent-950 dark:text-acent-200 dark:ring-acent-800" role="status">
                    目前沒有使用中的收款帳號，結帳暫停中。{{ setting.accounts.length ? '請在下方選一組「設為使用中」。' : '請先新增一組帳號。' }}
                </p>
                <p v-if="setting.pendingTransferOrders" class="text-sm text-steel-700 dark:text-steel-200">目前有 {{ setting.pendingTransferOrders }} 筆待匯款訂單，切換或修改使用中的帳號會寄信通知這些買家改匯新帳號。</p>
                <p v-if="isFull" class="text-sm text-steel-600 dark:text-steel-300">已達 {{ PAYMENT_ACCOUNT_LIMIT }} 組上限，要新增請先刪除不用的帳號。</p>

                <ul class="space-y-3">
                    <li
                        v-for="account in setting.accounts"
                        :key="account.id"
                        class="rounded-lg p-4 ring-1"
                        :class="account.isActive ? 'bg-main-50 ring-main-400 dark:bg-main-950 dark:ring-main-600' : 'bg-steel-50 ring-steel-200 dark:bg-steel-900 dark:ring-steel-700'"
                    >
                        <div class="flex flex-wrap items-start justify-between gap-2">
                            <div class="min-w-0 flex-1">
                                <div class="flex items-center gap-2">
                                    <TruncateText class="font-bold" :text="getPaymentAccountTitle(account)" />
                                    <span v-if="account.isActive" class="shrink-0 rounded-full bg-main-600 px-2 py-0.5 text-xs font-bold text-white">使用中</span>
                                </div>
                                <p class="mt-1 break-all text-sm text-steel-700 dark:text-steel-200">{{ account.bankCode }} {{ account.bankName }}｜{{ account.accountNo }}｜{{ account.accountName }}</p>
                                <!-- 銀行已不在清單（例如合併）等資料不合法的帳號不能設為使用中，server 也會擋 -->
                                <p v-if="validatePaymentInfo(account)" class="mt-1 text-sm font-bold text-acent-700 dark:text-acent-300">資料需要更新（{{ validatePaymentInfo(account) }}），請先編輯</p>
                            </div>
                            <div class="flex shrink-0 flex-wrap gap-2">
                                <UButton v-if="!account.isActive && !validatePaymentInfo(account)" size="xs" label="設為使用中" color="primary" :disabled="busy" @click="activateTarget = account" />
                                <UButton size="xs" label="編輯" color="primary" variant="outline" :disabled="busy" @click="openEditor(account)" />
                                <UButton v-if="!account.isActive" size="xs" label="刪除" color="red" variant="outline" :disabled="busy" @click="deleteTarget = account" />
                            </div>
                        </div>
                    </li>
                </ul>
            </template>

            <template #footer-start>
                <UButton v-if="activeAccount" label="停用收款（暫停下單）" color="red" variant="ghost" icon="i-heroicons-pause-circle" :disabled="busy" @click="showDeactivate = true" />
            </template>
            <template #footer>
                <UButton label="關閉" color="gray" variant="outline" :disabled="busy" @click="isOpen = false" />
            </template>
        </ModalLayout>

        <ShopPaymentAccountEditModal
            v-if="setting"
            v-model="showEditor"
            :account="editingAccount"
            :has-active="!!activeAccount"
            :pending-transfer-orders="setting.pendingTransferOrders"
            @saved="onSaved"
        />

        <ConfirmModal
            :model-value="!!activateTarget"
            title="切換使用中的收款帳號"
            :description="activateTarget ? `確定要改用「${getPaymentAccountTitle(activateTarget)}」？` : ''"
            confirm-label="設為使用中"
            :loading="busy"
            @update:model-value="(open) => { if (!open) activateTarget = null }"
            @confirm="confirmActivate"
        >
            <template v-if="activateTarget">
                <!-- 買家訂單頁是固定深色底，預覽也放在深色底上 -->
                <div class="rounded-xl bg-steel-950 p-1">
                    <ShopOrderPaymentInfoCard :info="activateTarget" />
                </div>
                <p v-if="setting?.pendingTransferOrders && activateChangesInfo" class="text-sm text-steel-700 dark:text-steel-200">
                    目前有 {{ setting.pendingTransferOrders }} 筆待匯款訂單會改顯示這組帳號，並寄信通知買家改匯；已經匯到原帳號的買家，確認入帳時請兩個帳戶都查一下。
                </p>
                <p v-if="activateChangesInfo" class="text-sm text-steel-600 dark:text-steel-300">切換後會寄通知信到站長信箱。</p>
            </template>
        </ConfirmModal>

        <ConfirmModal
            :model-value="!!deleteTarget"
            title="刪除收款帳號"
            :description="`確定要刪除「${deleteTarget ? getPaymentAccountTitle(deleteTarget) : ''}」？`"
            confirm-label="刪除"
            danger
            :loading="busy"
            @update:model-value="(open) => { if (!open) deleteTarget = null }"
            @confirm="confirmDelete"
        />

        <ConfirmModal
            v-model="showDeactivate"
            title="停用收款"
            :description="`停用後結帳會暫停，帳號都會保留，之後選一組「設為使用中」即可恢復。${setting?.pendingTransferOrders ? `目前有 ${setting.pendingTransferOrders} 筆待匯款訂單，停用後這些買家在訂單頁會看不到收款帳號，請自行聯絡買家。` : ''}`"
            confirm-label="停用收款"
            danger
            :loading="busy"
            @confirm="confirmDeactivate"
        />
    </UModal>
</template>

<script setup lang="ts">
import useOrderAPI from "~/composables/api/useOrderAPI"
import type { PaymentAccountSetting, ShopPaymentAccount } from "~/types/order"
import { PAYMENT_ACCOUNT_LIMIT, PAYMENT_ACCOUNT_TEST_TRANSFER_TOAST, getPaymentAccountTitle, isSamePaymentInfo, validatePaymentInfo } from "~/utils/shopPaymentInfo"

// 上架基礎設置 →「收款帳號」：管理多組收款帳號，切換使用中的那組（買家只看得到使用中那組）
// 使用中的帳號不能刪（先切換或停用收款）；新增、編輯在 EditModal，切換、刪除、停用用 ConfirmModal 確認
const isOpen = defineModel<boolean>({ default: false })

const { getPaymentAccounts, activatePaymentAccount, deletePaymentAccount, deactivatePaymentAccounts } = useOrderAPI()
const { sendToast } = useMyToast()

const setting = ref<PaymentAccountSetting | null>(null)
const loadFailed = ref(false)
const busy = ref(false)
const showEditor = ref(false)
const editingAccount = ref<ShopPaymentAccount | null>(null)
const activateTarget = ref<ShopPaymentAccount | null>(null)
const deleteTarget = ref<ShopPaymentAccount | null>(null)
const showDeactivate = ref(false)

const activeAccount = computed(() => setting.value?.accounts.find(account => account.isActive) ?? null)
const isFull = computed(() => (setting.value?.accounts.length ?? 0) >= PAYMENT_ACCOUNT_LIMIT)
//切換後買家看到的帳號是否真的不同（例如兩組只差在名稱就不寄通知）
const activateChangesInfo = computed(() => !!activateTarget.value && (!activeAccount.value || !isSamePaymentInfo(activeAccount.value, activateTarget.value)))

//快速關掉再打開時，只採用最後一次載入的結果，晚回來的舊回應不覆蓋
let loadId = 0
watch(isOpen, async (open) => {
    if (!open) return
    const id = ++loadId
    setting.value = null
    loadFailed.value = false
    const result = await getPaymentAccounts()
    if (id !== loadId || !isOpen.value) return
    if (result) setting.value = result
    else loadFailed.value = true
}, { immediate: true })

function openEditor(account: ShopPaymentAccount | null) {
    editingAccount.value = account
    showEditor.value = true
}

function onSaved(result: PaymentAccountSetting) {
    setting.value = result
}

//執行寫入並換成最新的設定，回傳 server 的結果；失敗時 fetchApiBase 已跳通知，回傳 null
async function run(action: () => Promise<PaymentAccountSetting | null>): Promise<PaymentAccountSetting | null> {
    busy.value = true
    const result = await action()
    busy.value = false
    if (result) setting.value = result
    return result
}

async function confirmActivate() {
    const target = activateTarget.value
    if (!target) return
    const result = await run(() => activatePaymentAccount(target.id))
    if (!result) return
    activateTarget.value = null
    sendToast(result.activeInfoChanged ? PAYMENT_ACCOUNT_TEST_TRANSFER_TOAST : { title: '已切換收款帳號', color: 'green', icon: 'i-heroicons-information-circle' })
}

async function confirmDelete() {
    const target = deleteTarget.value
    if (!target) return
    if (!await run(() => deletePaymentAccount(target.id))) return
    deleteTarget.value = null
    sendToast({ title: '已刪除收款帳號', color: 'green', icon: 'i-heroicons-information-circle' })
}

async function confirmDeactivate() {
    if (!await run(deactivatePaymentAccounts)) return
    showDeactivate.value = false
    sendToast({ title: '已停用收款，結帳暫停中', color: 'green', icon: 'i-heroicons-information-circle' })
}
</script>
