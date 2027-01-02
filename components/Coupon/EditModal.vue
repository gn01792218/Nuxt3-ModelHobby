<template>
    <FormModal
        v-model="isOpen"
        :title="source ? '編輯優惠券' : '新增優惠券'"
        :subtitle="source ? source.name : undefined"
        :icon="source ? undefined : 'i-heroicons-plus'"
        size="lg"
        :submit-label="source ? '儲存修改' : '新增'"
        :error="formError"
        :dirty="isDirty"
        :busy="submitting"
        @submit="submit"
    >
        <div class="space-y-4">
            <FormSection title="基本資料">
                <MyFormGroup :label="`名稱（只有你看得到，最多 ${COUPON_NAME_MAX_LENGTH} 字）`">
                    <MyInput v-model="form.name" :maxlength="COUPON_NAME_MAX_LENGTH" placeholder="例如：2027 新年活動" />
                </MyFormGroup>
                <MyFormGroup :label="`買家看到的名稱（最多 ${COUPON_TITLE_MAX_LENGTH} 字）`">
                    <MyInput v-model="form.title" :maxlength="COUPON_TITLE_MAX_LENGTH" placeholder="例如：新年滿千折百" />
                </MyFormGroup>
                <MyFormGroup :label="`說明（選填，買家看得到，最多 ${COUPON_DESCRIPTION_MAX_LENGTH} 字）`" class="sm:col-span-full">
                    <UTextarea v-model="form.description" :rows="2" autoresize :maxlength="COUPON_DESCRIPTION_MAX_LENGTH" />
                </MyFormGroup>
                <UCheckbox v-model="form.isActive" label="啟用" class="sm:col-span-full" />
            </FormSection>

            <FormSection title="發放方式">
                <URadioGroup v-model="form.distribution" :options="distributionOptions" class="sm:col-span-full" :disabled="distributionLocked" />
                <p v-if="distributionLocked" class="text-xs text-steel-600 dark:text-steel-300 sm:col-span-full">已發放或已有人使用，不能改發放方式。</p>
                <MyFormGroup v-if="form.distribution === CouponDistribution.優惠碼" label="優惠碼（6～20 碼英文、數字或連字號，不分大小寫）">
                    <MyInput v-model="form.code" :maxlength="20" autocomplete="off" placeholder="例如 NEWYEAR2027" />
                </MyFormGroup>
                <UCheckbox v-if="form.distribution !== CouponDistribution.會員專屬" v-model="form.promote" label="在商店與購物車宣傳" class="self-end sm:col-span-full" />
            </FormSection>

            <FormSection title="折扣">
                <URadioGroup v-model="form.discountType" :options="discountTypeOptions" class="sm:col-span-full" />
                <p v-if="distributionLocked" class="text-xs text-steel-600 dark:text-steel-300 sm:col-span-full">已發放或已有人使用，不能改成或改掉「只送模幣」。</p>
                <MyFormGroup v-if="form.discountType === CouponDiscountType.折抵金額" label="折抵金額（NT$）">
                    <MyInput v-model="form.discountValue" type="number" inputmode="numeric" min="1" />
                </MyFormGroup>
                <template v-else-if="form.discountType === CouponDiscountType.百分比折扣">
                    <MyFormGroup :label="percentLabel">
                        <MyInput v-model="form.discountValue" type="number" inputmode="numeric" min="1" max="99" />
                    </MyFormGroup>
                    <MyFormGroup label="最多折抵金額（NT$，選填）">
                        <MyInput v-model="form.maxDiscount" type="number" inputmode="numeric" min="1" placeholder="不限" />
                    </MyFormGroup>
                </template>
                <p v-else-if="form.discountType === CouponDiscountType.免運費" class="text-xs text-steel-600 dark:text-steel-300 sm:col-span-full">折抵下單時的基本運費；面交或已達免運門檻時不能使用，事後追加的運費不折抵。</p>
                <MyFormGroup v-if="!isCoinOnly" label="最低消費（適用商品的小計，NT$，選填）">
                    <MyInput v-model="form.minSpend" type="number" inputmode="numeric" min="0" placeholder="不限" />
                </MyFormGroup>
                <MyFormGroup :label="isCoinOnly ? `送幾枚${COIN_NAME}` : `另送${COIN_NAME}（枚，選填，訂單完成後入帳）`">
                    <MyInput v-model="form.coinBonus" type="number" inputmode="numeric" :min="isCoinOnly ? 1 : 0" :placeholder="isCoinOnly ? '' : '不送'" />
                </MyFormGroup>
                <p v-if="isCoinOnly" class="text-xs text-steel-600 dark:text-steel-300 sm:col-span-full">
                    不折抵金額，每人限領一次：{{ form.distribution === CouponDistribution.會員專屬 ? '發給會員時直接存入模幣並寄信通知，發出後不能收回' : '會員在「優惠券與模幣」輸入代碼領取' }}。
                </p>
            </FormSection>

            <FormSection title="期間與次數">
                <DateField v-model="form.startDate" label="開始日（選填）" />
                <DateField v-model="form.endDate" label="結束日（選填，用到當天結束）" />
                <MyFormGroup :label="isCoinOnly ? '總共可領幾人（選填）' : '總使用次數（選填）'">
                    <MyInput v-model="form.totalLimit" type="number" inputmode="numeric" min="1" placeholder="不限" />
                </MyFormGroup>
                <MyFormGroup v-if="!isCoinOnly" label="每人可用次數（選填）">
                    <MyInput v-model="form.perUserLimit" type="number" inputmode="numeric" min="1" placeholder="不限" />
                </MyFormGroup>
            </FormSection>

            <FormSection v-if="!isCoinOnly" title="適用範圍" hint="都不選就是全店；不同欄位要全部符合，同一欄位符合任一個即可">
                <MyFormGroup label="指定商品" class="sm:col-span-full">
                    <USelectMenu v-model="form.scope.listingIds" :options="listingOptions" value-attribute="value" option-attribute="label" multiple searchable searchable-placeholder="輸入商品名稱或編號" placeholder="不限" aria-label="指定商品" :loading="listingsLoading">
                        <template #label>{{ selectedLabel(form.scope.listingIds.length) }}</template>
                        <template #option-empty="{ query }">找不到「{{ query }}」</template>
                    </USelectMenu>
                </MyFormGroup>
                <MyFormGroup v-for="field in STRING_SCOPE_FIELDS" :key="field.key" :label="field.label">
                    <USelectMenu v-model="form.scope[field.key]" :options="stringScopeOptions[field.key]" multiple searchable placeholder="不限" :aria-label="field.label">
                        <template #label>{{ selectedLabel(form.scope[field.key].length, form.scope[field.key]) }}</template>
                    </USelectMenu>
                </MyFormGroup>
                <p v-if="staleScopeText" class="text-xs text-acent-700 dark:text-acent-300 sm:col-span-full" role="note">
                    已失效、比對不到任何商品：{{ staleScopeText }}。建議取消勾選；同一欄位全部取消就是不限。
                </p>
                <MyFormGroup label="商品狀態">
                    <USelectMenu v-model="form.scope.statuses" :options="COUPON_STATUS_OPTIONS" value-attribute="value" option-attribute="label" multiple placeholder="不限" aria-label="商品狀態">
                        <template #label>{{ selectedLabel(form.scope.statuses.length, statusLabels) }}</template>
                    </USelectMenu>
                </MyFormGroup>
            </FormSection>
        </div>
    </FormModal>
</template>

<script setup lang="ts">
import useCouponAPI from '~/composables/api/useCouponAPI'
import useShopAPI from '~/composables/api/useShopAPI'
import { CouponDiscountType, CouponDistribution, type AdminCoupon, type CouponScope } from '~/types/coupon'
import type { Listing } from '~/types/shop'
import { useMyModelStore } from '~/store/useMyModelStore'
import {
    COUPON_DESCRIPTION_MAX_LENGTH, COUPON_DISCOUNT_TYPE_OPTIONS, COUPON_DISTRIBUTION_OPTIONS, COUPON_NAME_MAX_LENGTH, COUPON_STATUS_OPTIONS,
    COUPON_TITLE_MAX_LENGTH, COUPON_TYPE_OPTIONS, EMPTY_COUPON_SCOPE, formatPercentOff, fromCouponPeriod, parseCouponInput, toCouponPeriod,
} from '~/utils/coupon'
import { getListingTitle } from '~/utils/shopListing'
import { COIN_NAME } from '~/utils/coin'

// 新增／編輯優惠券：source 有值為編輯；編輯的是複本，儲存成功才交給父層更新列表
const props = defineProps<{ source: AdminCoupon | null }>()
const emit = defineEmits<{ saved: [coupon: AdminCoupon] }>()
const isOpen = defineModel<boolean>({ default: false })

const { createCoupon, updateCoupon } = useCouponAPI()
const { getAdminListings } = useShopAPI()
const { lists: modelOptionLists, brandOptions, scaleOptions, themeOptions } = useModelOptions()
const { setLoadingState } = useMyModelStore()
const { sendToast } = useMyToast()

type StringScopeKey = 'brands' | 'types' | 'scales' | 'themes'
const STRING_SCOPE_FIELDS: { key: StringScopeKey, label: string }[] = [
    { key: 'brands', label: '品牌' },
    { key: 'types', label: '類型' },
    { key: 'scales', label: '比例／等級' },
    { key: 'themes', label: '題材' },
]
const baseStringScopeOptions = computed<Record<StringScopeKey, string[]>>(() => ({
    brands: brandOptions.value,
    types: COUPON_TYPE_OPTIONS,
    scales: scaleOptions.value,
    themes: themeOptions.value,
}))
// 已不在選項清單的值（選項被刪除）：仍放進下拉選單讓站長可以取消勾選；選項清單還沒載入時不判斷
const staleStrings = computed<Record<StringScopeKey, string[]>>(() => {
    const stale = (key: StringScopeKey) => key !== 'types' && !modelOptionLists.value
        ? []
        : form.value.scope[key].filter(name => !baseStringScopeOptions.value[key].includes(name))
    return { brands: stale('brands'), types: stale('types'), scales: stale('scales'), themes: stale('themes') }
})
const stringScopeOptions = computed<Record<StringScopeKey, string[]>>(() => ({
    brands: [...baseStringScopeOptions.value.brands, ...staleStrings.value.brands],
    types: [...baseStringScopeOptions.value.types, ...staleStrings.value.types],
    scales: [...baseStringScopeOptions.value.scales, ...staleStrings.value.scales],
    themes: [...baseStringScopeOptions.value.themes, ...staleStrings.value.themes],
}))
const statusLabels = computed(() => form.value.scope.statuses.map(status => COUPON_STATUS_OPTIONS.find(option => option.value === status)?.label ?? ''))

function createForm(source: AdminCoupon | null) {
    const period = fromCouponPeriod(source?.startsAt ?? null, source?.endsAt ?? null)
    return {
        name: source?.name ?? '',
        title: source?.title ?? '',
        description: source?.description ?? '',
        distribution: source?.distribution ?? CouponDistribution.優惠碼,
        code: source?.code ?? '',
        discountType: source?.discountType ?? CouponDiscountType.折抵金額,
        discountValue: source && (source.discountType === CouponDiscountType.折抵金額 || source.discountType === CouponDiscountType.百分比折扣) ? source.discountValue as number | null : null,
        maxDiscount: source?.maxDiscount ?? null,
        minSpend: source?.minSpend || null,
        coinBonus: source?.coinBonus || null,
        startDate: period.startDate,
        endDate: period.endDate,
        totalLimit: source?.totalLimit ?? null,
        perUserLimit: source?.perUserLimit ?? null,
        scope: structuredClone(toRaw(source?.scope ?? EMPTY_COUPON_SCOPE)) as CouponScope,
        promote: source?.promote ?? true,
        isActive: source?.isActive ?? true,
    }
}
const form = ref(createForm(null))
const { isDirty, markClean } = useFormDirty(() => form.value)
const formError = ref('')
const distributionLocked = computed(() => !!props.source && (props.source.grantCount > 0 || props.source.usedCount > 0))
const isCoinOnly = computed(() => form.value.discountType === CouponDiscountType.只送模幣)
// 只送模幣的券不能自動套用（要會員輸入代碼領取或站長發放）；已發放或已有人使用的券不能在只送模幣與其他折扣方式之間切換
const distributionOptions = computed(() => COUPON_DISTRIBUTION_OPTIONS.map(option => ({
    value: option.value,
    label: `${option.label}：${option.hint}`,
    disabled: isCoinOnly.value && option.value === CouponDistribution.自動套用,
})))
const discountTypeOptions = computed(() => COUPON_DISCOUNT_TYPE_OPTIONS.map(option => ({
    ...option,
    disabled: distributionLocked.value && (option.value === CouponDiscountType.只送模幣) !== (props.source?.discountType === CouponDiscountType.只送模幣),
})))
const percentLabel = computed(() => {
    const value = Number(form.value.discountValue)
    return `折掉的百分比（1～99${Number.isInteger(value) && value >= 1 && value <= 99 ? `，等於打 ${formatPercentOff(value)}` : ''}）`
})

const listings = ref<Listing[]>([])
const listingsLoading = ref(false)
const listingsLoaded = ref(false)
// 已被刪除的指定商品：這次開啟視窗時清單載入成功才判斷，放進下拉選單標成「已刪除」讓站長可以取消勾選
const staleListingIds = computed(() => listingsLoaded.value
    ? form.value.scope.listingIds.filter(id => !listings.value.some(listing => listing.id === id))
    : [])
const listingOptions = computed(() => [
    ...listings.value.map(listing => ({ value: listing.id, label: `#${listing.id} ${getListingTitle(listing)}` })),
    ...staleListingIds.value.map(id => ({ value: id, label: `#${id}（已刪除）` })),
])
const staleScopeText = computed(() => [
    ...staleListingIds.value.map(id => `商品 #${id}（已刪除）`),
    ...STRING_SCOPE_FIELDS.flatMap(field => staleStrings.value[field.key].map(name => `${field.label}「${name}」`)),
].join('、'))
// 每次開啟都重新載入：沿用舊清單會把之後新上架的商品誤標成已刪除；載入失敗時不判斷失效
let listingsRequest = 0
async function loadListings() {
    const request = ++listingsRequest
    listingsLoaded.value = false
    listingsLoading.value = true
    const result = await getAdminListings()
    if (request !== listingsRequest) return
    listingsLoading.value = false
    if (!result) return
    listings.value = result
    listingsLoaded.value = true
}

watch(isOpen, (open) => {
    if (!open) return
    form.value = createForm(props.source)
    formError.value = ''
    markClean()
    loadListings()
})

function selectedLabel(count: number, names?: string[]) {
    if (!count) return '不限'
    return names && count <= 2 ? names.join('、') : `已選 ${count} 項`
}

function buildPayload() {
    const { startDate, endDate, ...rest } = form.value
    return { ...rest, ...toCouponPeriod(startDate, endDate) }
}

const { submitting, submit } = useSubmitting(save)
async function save() {
    const parsed = parseCouponInput(buildPayload())
    formError.value = parsed.error ?? ''
    if (parsed.error !== undefined) return
    setLoadingState(true)
    const saved = props.source ? await updateCoupon(props.source.id, parsed.data) : await createCoupon(parsed.data)
    setLoadingState(false)
    if (!saved) return
    emit('saved', saved)
    sendToast({ title: props.source ? '已儲存優惠券' : '已新增優惠券', color: 'green', icon: 'i-heroicons-information-circle' })
    isOpen.value = false
}
</script>
