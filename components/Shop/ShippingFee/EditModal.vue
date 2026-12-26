<template>
    <FormModal
        v-model="isOpen"
        title="修改超商運費"
        description="依商品總額（折抵前）分級距，整筆訂單收一次；最後一級為「以上不限」。儲存後立即生效，已成立的訂單運費不變，正在結帳的買家送出時會被要求重新確認金額。"
        size="lg"
        submit-label="儲存運費"
        :error="error"
        :dirty="isDirty"
        :busy="submitting"
        @submit="submit"
    >
        <div class="space-y-4">
            <FormSection v-for="method in CVS_SHIPPING_METHODS" :key="method" :title="method" :hint="`最多 ${SHIPPING_FEE_LIMITS.maxTiers} 級`" :columns="1">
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
        </div>
    </FormModal>
</template>

<script setup lang="ts">
import useShopAPI from '~/composables/api/useShopAPI'
import { CVS_SHIPPING_METHODS, type CvsShippingMethod, type ShippingFeeTable } from '~/data/shop'
import type { ShippingFeeTier } from '~/types/shop'
import { SHIPPING_FEE_LIMITS } from '~/utils/shippingFee'

// 修改超商運費級距表：編輯的是複本，儲存成功才通知父層；檢查規則與 server 共用 parseShippingFeeTable
const props = defineProps<{ source: ShippingFeeTable }>()
const emit = defineEmits<{ saved: [table: ShippingFeeTable] }>()
const isOpen = defineModel<boolean>({ default: false })

const { updateShippingFeeTable } = useShopAPI()
const { sendToast } = useMyToast()

//欄位清空時 MyInput 會給 null
type TierForm = { maxAmount: number | null, fee: number | null }
const form = ref<Record<CvsShippingMethod, TierForm[]>>(cloneTable(props.source))
const error = ref('')
const { isDirty, markClean } = useFormDirty(() => form.value)
watch(isOpen, (open) => {
    if (!open) return
    form.value = cloneTable(props.source)
    error.value = ''
    markClean()
})

function cloneTable(table: ShippingFeeTable): Record<CvsShippingMethod, TierForm[]> {
    return Object.fromEntries(CVS_SHIPPING_METHODS.map(method => [method, table[method].map(tier => ({ ...tier }))])) as Record<CvsShippingMethod, TierForm[]>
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
    const parsed = parseShippingFeeTable(form.value as Record<CvsShippingMethod, ShippingFeeTier[]>)
    error.value = parsed.error ?? ''
    if (parsed.error !== undefined) return
    const saved = await updateShippingFeeTable(parsed.data)
    //失敗時錯誤訊息由 API 層 toast，彈窗保持開啟可修正後重試
    if (!saved) return
    emit('saved', saved)
    sendToast({ title: '已更新超商運費', color: 'green', icon: 'i-heroicons-information-circle' })
    isOpen.value = false
}
</script>
