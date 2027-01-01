<template>
    <FormModal
        v-model="isOpen"
        title="修改取貨方式與運費"
        description="交貨便／店到店依商品總額（折抵前）分級距、最後一級為「以上不限」，賣貨便每筆固定，都是整筆訂單收一次；面交固定免運。儲存後立即生效，已成立的訂單不受影響，正在結帳的買家送出時會被要求重新確認。"
        size="lg"
        submit-label="儲存設定"
        :error="error"
        :dirty="isDirty"
        :busy="submitting"
        @submit="submit"
    >
        <div class="space-y-4">
            <FormSection title="啟用的取貨方式" hint="至少啟用一種；關閉的方式在商品頁、購物車與結帳都不再列出（條款頁仍列出全部），運費設定會保留" :columns="1">
                <div class="flex flex-wrap gap-x-6 gap-y-2">
                    <UCheckbox
                        v-for="method in ALL_SHIPPING_METHODS" :key="method" :label="getShippingMethodLabel(method)"
                        :model-value="enabledMethods.includes(method)" @update:model-value="(checked: boolean) => setEnabled(method, checked)"
                    />
                </div>
                <p v-if="!enabledMethods.includes(ShippingMethod.面交)" class="text-xs text-ochre-700 dark:text-ochre-300">
                    關閉面交後，標記「僅限面交」的商品會暫時無法購買，購物車裡已有的也無法結帳。{{ meetupOnlyCountText }}
                </p>
            </FormSection>
            <FormSection v-for="method in enabledCvsMethods" :key="method" :title="method" :hint="`最多 ${SHIPPING_FEE_LIMITS.maxTiers} 級`" :columns="1">
                <ol class="space-y-2">
                    <li v-for="(tier, index) in form[method]" :key="index" class="flex flex-wrap items-end gap-2">
                        <UFormGroup :label="index === 0 ? '商品總額上限（元）' : undefined" class="w-40">
                            <p v-if="index === form[method].length - 1" class="py-1.5 text-sm text-steel-600 dark:text-steel-300">
                                {{ index === 0 ? '不限金額' : `${formatAmount(form[method][index - 1].maxAmount)} 元以上` }}
                            </p>
                            <MyInput v-else v-model="tier.maxAmount" type="number" :aria-label="`${method} 第 ${index + 1} 級的商品總額上限`" />
                        </UFormGroup>
                        <UFormGroup :label="index === 0 ? '運費（元）' : undefined" class="w-28">
                            <MyInput v-model="tier.fee" type="number" :aria-label="`${method} 第 ${index + 1} 級的運費`" />
                        </UFormGroup>
                        <UButton
                            color="gray" variant="ghost" icon="i-heroicons-trash" :aria-label="`刪除 ${method} 第 ${index + 1} 級`"
                            :disabled="form[method].length <= 1" @click="removeTier(method, index)"
                        />
                    </li>
                </ol>
                <UButton
                    size="sm" color="gray" icon="i-heroicons-plus" label="新增級距" class="justify-self-start"
                    :disabled="form[method].length >= SHIPPING_FEE_LIMITS.maxTiers" @click="addTier(method)"
                />
            </FormSection>
            <FormSection v-if="enabledMethods.includes(ShippingMethod.賣貨便)" title="7-11 賣貨便" hint="每筆固定，買家在賣貨便線上付款" :columns="1">
                <UFormGroup label="運費（元）" class="w-28">
                    <MyInput v-model="myshipFee" type="number" aria-label="7-11 賣貨便的運費" />
                </UFormGroup>
            </FormSection>
        </div>
    </FormModal>
</template>

<script setup lang="ts">
import useShopAPI from '~/composables/api/useShopAPI'
import { ALL_SHIPPING_METHODS, CVS_SHIPPING_METHODS, ShippingMethod, type CvsShippingMethod, type ShippingFeeTable } from '~/data/shop'
import type { PublicListingSummary, ShippingFeeTier } from '~/types/shop'
import useApiBase from '~/composables/api/useApiBase'
import { SHIPPING_FEE_LIMITS } from '~/utils/shippingFee'

// 修改取貨方式的啟用與運費表（交貨便／店到店級距、賣貨便固定運費），關閉的方式收起運費欄位但保留原值：編輯的是複本，儲存成功才通知父層；檢查規則與 server 共用 parseShippingFeeTable
const props = defineProps<{ source: ShippingFeeTable }>()
const emit = defineEmits<{ saved: [table: ShippingFeeTable] }>()
const isOpen = defineModel<boolean>({ default: false })

const { updateShippingFeeTable } = useShopAPI()
const { fetchApiBase } = useApiBase()
const { sendToast } = useMyToast()

//欄位清空時 MyInput 會給 null
type TierForm = { maxAmount: number | null, fee: number | null }
const form = ref<Record<CvsShippingMethod, TierForm[]>>(cloneTable(props.source))
const myshipFee = ref<number | null>(props.source[ShippingMethod.賣貨便])
const enabledMethods = ref<ShippingMethod[]>(getEnabledShippingMethods(props.source))
const enabledCvsMethods = computed(() => pickCvsShippingMethods(enabledMethods.value))
const error = ref('')
// 關閉面交會影響的商品數：前台買得到（上架中、還有剩餘數量）且僅限面交的商品，每次開彈窗重抓；抓不到時不顯示數字
const meetupOnlyCount = ref<number | null>(null)
const meetupOnlyCountText = computed(() => {
    if (meetupOnlyCount.value === null) return ''
    return meetupOnlyCount.value ? `目前有 ${meetupOnlyCount.value} 件僅限面交的商品在架上。` : '目前沒有僅限面交的商品在架上。'
})
async function loadMeetupOnlyCount() {
    meetupOnlyCount.value = null
    const listings = await fetchApiBase('/api/shop/live-listings', 'get', undefined, undefined, { silentError: true }) as PublicListingSummary[] | null
    if (listings) meetupOnlyCount.value = listings.filter(listing => listing.meetupOnly).length
}
const { isDirty, markClean } = useFormDirty(() => ({ tiers: form.value, myshipFee: myshipFee.value, enabledMethods: enabledMethods.value }))
watch(isOpen, (open) => {
    if (!open) return
    form.value = cloneTable(props.source)
    myshipFee.value = props.source[ShippingMethod.賣貨便]
    enabledMethods.value = getEnabledShippingMethods(props.source)
    error.value = ''
    loadMeetupOnlyCount()
    markClean()
})

function cloneTable(table: ShippingFeeTable): Record<CvsShippingMethod, TierForm[]> {
    return Object.fromEntries(CVS_SHIPPING_METHODS.map(method => [method, table[method].map(tier => ({ ...tier }))])) as Record<CvsShippingMethod, TierForm[]>
}

//維持 ALL_SHIPPING_METHODS 的順序，useFormDirty 比對時勾回原狀態就不算修改
function setEnabled(method: ShippingMethod, checked: boolean) {
    enabledMethods.value = ALL_SHIPPING_METHODS.filter(item => item === method ? checked : enabledMethods.value.includes(item))
}

function formatAmount(value: number | null) {
    return value === null ? '?' : (value + 1).toLocaleString('en-US')
}

// 新增級距插在「以上不限」那一級前面，上限預設比前一級多 1000
function addTier(method: CvsShippingMethod) {
    const tiers = form.value[method]
    const last = tiers[tiers.length - 1]
    const prevMax = tiers.length > 1 ? tiers[tiers.length - 2].maxAmount : null
    tiers.splice(tiers.length - 1, 0, { maxAmount: (prevMax ?? 0) + 1000, fee: last.fee })
}
function removeTier(method: CvsShippingMethod, index: number) {
    form.value[method].splice(index, 1)
}

const { submitting, submit } = useSubmitting(save)
async function save() {
    const parsed = parseShippingFeeTable({
        ...(form.value as Record<CvsShippingMethod, ShippingFeeTier[]>),
        [ShippingMethod.賣貨便]: myshipFee.value,
        disabledMethods: ALL_SHIPPING_METHODS.filter(method => !enabledMethods.value.includes(method)),
    })
    error.value = parsed.error ?? ''
    if (parsed.error !== undefined) return
    const saved = await updateShippingFeeTable(parsed.data)
    //失敗時錯誤訊息由 API 層 toast，彈窗保持開啟可修正後重試
    if (!saved) return
    emit('saved', saved)
    sendToast({ title: '已更新取貨方式與運費', color: 'green', icon: 'i-heroicons-information-circle' })
    isOpen.value = false
}
</script>
