<template>
    <FormModal
        v-model="isOpen"
        title="休假模式"
        description="休假中商品照常顯示、可加入購物車與聯絡賣家，但不能結帳下單；已成立的訂單照常處理。全站休假時所有商品都暫停接單，我的商店休假只影響自己帳號建立的模型商品（不論已組裝或未組裝）。"
        icon="i-heroicons-moon"
        :error="errorMessage"
        :busy="submitting"
        :submit-disabled="!loaded"
        :dirty="isDirty"
        @submit="submit"
    >
        <template v-if="loaded && setting">
            <!-- 休假只擋新訂單：先列出還要處理的訂單，方便休假前出貨 -->
            <UAlert
                :color="pendingTotal ? 'ochre' : 'gray'"
                variant="subtle"
                icon="i-heroicons-clipboard-document-list"
                :title="pendingTotal ? `目前有 ${setting.pendingOrders.unpaid} 筆待付款／待確認入帳、${setting.pendingOrders.awaitingDelivery} 筆待出貨／待面交訂單` : '目前沒有待處理的訂單'"
            >
                <template v-if="pendingTotal" #description>
                    休假期間這些訂單仍要處理（逾期未付款會照常自動取消）。<NuxtLink to="/User/MyModel/Orders" class="underline" @click="isOpen = false">前往訂單管理</NuxtLink>
                </template>
            </UAlert>
            <ShopVacationFields v-model="form.site" title="全站商店" hint="站長統一關閉全站商店，所有賣家的商品都暫停接單；開啟時前台優先顯示這裡的說明" :kind="VacationKind.Site" />
            <ShopVacationFields v-model="form.mine" title="我的商店" hint="只關閉自己帳號上架的商品" :kind="VacationKind.Seller" />
        </template>
        <p v-else-if="!loadFailed" class="py-6 text-center text-sm text-steel-600 dark:text-steel-300" role="status">載入中…</p>
    </FormModal>
</template>

<script setup lang="ts">
import useShopAPI, { LISTINGS_KEYS } from "~/composables/api/useShopAPI"
import { VacationKind, fromVacationForm, parseVacationInput, toVacationForm, EMPTY_VACATION } from "~/utils/shopVacation"

// 賣場設定：全站商店與自己帳號商店的休假模式，打開時讀最新設定（含待處理訂單數），只送出有修改的那一組
// 讀到與儲存後的設定寫回 useAdminVacation 的共用狀態，選單與頁面上方的提示跟著更新
const isOpen = defineModel<boolean>({ default: false })

const { updateVacation } = useShopAPI()
const { setting, load } = useAdminVacation()
const { sendToast } = useMyToast()

const form = ref({ site: toVacationForm(EMPTY_VACATION), mine: toVacationForm(EMPTY_VACATION) })
const loaded = ref(false)
//載入失敗時不能用空白表單當初始值，否則直接儲存會把原本的設定清掉
const loadFailed = ref(false)
const errorMessage = ref('')
const { isDirty, markClean } = useFormDirty(() => form.value)
const pendingTotal = computed(() => setting.value ? setting.value.pendingOrders.unpaid + setting.value.pendingOrders.awaitingDelivery : 0)

//快速關掉再打開時，只採用最後一次載入的結果，晚回來的舊回應不覆蓋
let loadId = 0
watch(isOpen, async (open) => {
    if (!open) return
    const id = ++loadId
    errorMessage.value = ''
    loaded.value = false
    loadFailed.value = false
    const current = await load()
    if (id !== loadId || !isOpen.value) return
    if (!current) {
        loadFailed.value = true
        errorMessage.value = '目前的設定載入失敗，請關閉後再試一次'
        return
    }
    form.value = { site: toVacationForm(current.site), mine: toVacationForm(current.mine) }
    markClean()
    loaded.value = true
}, { immediate: true })

const TARGETS = [
    { key: 'site', label: '全站商店' },
    { key: 'mine', label: '我的商店' },
] as const

const { submitting, submit } = useSubmitting(async () => {
    if (!loaded.value || !setting.value) return
    for (const { key, label } of TARGETS) {
        const result = parseVacationInput(fromVacationForm(form.value[key]))
        if (result.error !== undefined) {
            errorMessage.value = `${label}：${result.error}`
            return
        }
        if (JSON.stringify(result.data) === JSON.stringify(setting.value[key])) continue
        const updated = await updateVacation(key, result.data)
        if (!updated) return
        //每存好一組就寫回，另一組失敗時重送不會再送已存好的那組
        setting.value = { ...setting.value, [key]: updated }
    }
    errorMessage.value = ''
    //這次瀏覽已抓過的前台資料（全站休假設定、帶賣家休假的公開商品列表）清掉，回到前台會重抓
    clearNuxtData(['shop-site-vacation', ...LISTINGS_KEYS])
    sendToast({ title: '已儲存休假設定', color: 'green', icon: 'i-heroicons-information-circle' })
    isOpen.value = false
})
</script>
