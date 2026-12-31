<template>
    <FormModal
        v-model="isOpen"
        :title="source ? '編輯買就送活動' : '新增買就送活動'"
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
                <MyFormGroup label="要送的套件" class="sm:col-span-full">
                    <USelect v-model="form.kitSlug" :options="kitOptions" option-attribute="label" value-attribute="value" placeholder="請選擇" aria-label="要送的套件" />
                </MyFormGroup>
                <MyFormGroup :label="`名稱（只有你看得到，最多 ${KIT_CAMPAIGN_NAME_MAX_LENGTH} 字）`">
                    <MyInput v-model="form.name" :maxlength="KIT_CAMPAIGN_NAME_MAX_LENGTH" placeholder="例如：新年買鋼彈送小鋼丸" />
                </MyFormGroup>
                <MyFormGroup :label="`買家看到的活動名稱（最多 ${KIT_CAMPAIGN_TITLE_MAX_LENGTH} 字）`">
                    <MyInput v-model="form.title" :maxlength="KIT_CAMPAIGN_TITLE_MAX_LENGTH" placeholder="例如：新年買就送" />
                </MyFormGroup>
                <MyFormGroup :label="`祝福（選填，寫進禮物與通知信，最多 ${KIT_CAMPAIGN_MESSAGE_MAX_LENGTH} 字）`" class="sm:col-span-full">
                    <UTextarea v-model="form.message" :rows="2" autoresize :maxlength="KIT_CAMPAIGN_MESSAGE_MAX_LENGTH" placeholder="例如：謝謝你的支持，新年快樂！" />
                </MyFormGroup>
                <UCheckbox v-model="form.isActive" label="啟用（停用後確認入帳不再送禮，前台也不再宣傳）" class="sm:col-span-full" />
            </FormSection>

            <FormSection title="活動期間" hint="訂單成立時間在期間內才送；期間內下單、活動結束後才確認收款的照樣送">
                <DateField v-model="form.startDate" label="開始日" />
                <DateField v-model="form.endDate" label="結束日（用到當天結束）" />
            </FormSection>

            <FormSection title="活動商品" hint="訂單含任一件活動商品，站長按「確認入帳」時就送；退款不收回" :columns="1">
                <MyFormGroup label="活動商品">
                    <USelectMenu v-model="form.listingIds" :options="listingOptions" value-attribute="value" option-attribute="label" multiple searchable searchable-placeholder="輸入商品名稱或編號" placeholder="請選擇" aria-label="活動商品" :loading="listingsLoading">
                        <template #label>{{ form.listingIds.length ? `已選 ${form.listingIds.length} 個` : '請選擇' }}</template>
                        <template #option-empty="{ query }">找不到「{{ query }}」</template>
                    </USelectMenu>
                </MyFormGroup>
                <ul v-if="form.listingIds.length" class="flex flex-wrap gap-1">
                    <li v-for="id in form.listingIds" :key="id" class="rounded px-2 py-0.5 text-xs" :class="listingIssue(id) ? 'bg-acent-100 text-acent-800 dark:bg-acent-900 dark:text-acent-200' : 'bg-steel-200 text-steel-700 dark:bg-steel-800 dark:text-steel-200'">
                        {{ listingLabel(id) }}
                    </li>
                </ul>
                <p v-if="hasStale" class="text-xs text-acent-700 dark:text-acent-300" role="note">標示為已下架、已售完或已刪除的商品前台不會宣傳，建議移除或換成其他商品。</p>
            </FormSection>

            <FormSection title="送幾盒" hint="同一張訂單重複確認入帳不會多送；套件有限量時送完為止（在「數位套件」設定）">
                <MyFormGroup :label="`每張訂單送幾盒（1～${KIT_CAMPAIGN_PER_ORDER_MAX}）`">
                    <UInput v-model="form.perOrder" type="number" inputmode="numeric" :min="1" :max="KIT_CAMPAIGN_PER_ORDER_MAX" aria-label="每張訂單送幾盒" />
                </MyFormGroup>
                <MyFormGroup :label="`每人最多送幾盒（選填，1～${KIT_CAMPAIGN_PER_USER_MAX}）`">
                    <UInput v-model="form.perUserLimit" type="number" inputmode="numeric" :min="1" :max="KIT_CAMPAIGN_PER_USER_MAX" placeholder="不限" aria-label="每人最多送幾盒" />
                </MyFormGroup>
                <UCheckbox v-model="form.perItem" label="依活動商品件數倍增（例如每買 1 件送 1 盒，買 3 件送 3 盒）" class="sm:col-span-full" />
                <p class="text-xs text-steel-600 dark:text-steel-300 sm:col-span-full" aria-live="polite">買家會看到：{{ quantityPreview }}</p>
            </FormSection>
        </div>
    </FormModal>
</template>

<script setup lang="ts">
import useDigitalKitAPI from '~/composables/api/useDigitalKitAPI'
import useShopAPI from '~/composables/api/useShopAPI'
import type { AdminKitCampaign, DigitalKitSummary } from '~/types/digitalKit'
import { ListingStatus, type Listing } from '~/types/shop'
import { useMyModelStore } from '~/store/useMyModelStore'
import { KIT_CAMPAIGN_MESSAGE_MAX_LENGTH, KIT_CAMPAIGN_NAME_MAX_LENGTH, KIT_CAMPAIGN_PER_ORDER_MAX, KIT_CAMPAIGN_PER_USER_MAX, KIT_CAMPAIGN_TITLE_MAX_LENGTH, describeKitCampaignQuantity, parseKitCampaignInput } from '~/utils/kitCampaign'
import { fromCouponPeriod, toCouponPeriod } from '~/utils/coupon'
import { getListingTitle } from '~/utils/shopListing'

// 新增／編輯「買就送」活動：source 有值為編輯；編輯的是複本，儲存成功才把最新清單交給父層
const props = defineProps<{ source: AdminKitCampaign | null, kits: DigitalKitSummary[] }>()
const emit = defineEmits<{ saved: [campaigns: AdminKitCampaign[]] }>()
const isOpen = defineModel<boolean>({ default: false })

const { createKitCampaign, updateKitCampaign } = useDigitalKitAPI()
const { getAdminListings } = useShopAPI()
const { setLoadingState } = useMyModelStore()
const { sendToast } = useMyToast()

function createForm(source: AdminKitCampaign | null) {
    //新活動預設今天開始、30 天後結束（用天數算，月底建立也不會跳到下下個月）
    const today = new Date()
    const period = source ? fromCouponPeriod(source.startsAt, source.endsAt) : { startDate: today, endDate: new Date(today.getFullYear(), today.getMonth(), today.getDate() + 30) }
    return {
        kitSlug: source?.kitSlug ?? props.kits[0]?.slug ?? '',
        name: source?.name ?? '',
        title: source?.title ?? '',
        message: source?.message ?? '',
        isActive: source?.isActive ?? true,
        startDate: period.startDate as Date | null,
        endDate: period.endDate as Date | null,
        listingIds: [...(source?.listingIds ?? [])],
        perOrder: (source?.perOrder ?? 1) as number | string,
        perItem: source?.perItem ?? false,
        perUserLimit: (source?.perUserLimit ?? '') as number | string,
    }
}
const form = ref(createForm(null))
const { isDirty, markClean } = useFormDirty(() => form.value)
const formError = ref('')
//輸入中數字不合法時預覽沿用 1 盒、不限
const quantityPreview = computed(() => {
    const perOrder = Number(form.value.perOrder)
    const perUserLimit = Number(form.value.perUserLimit)
    return describeKitCampaignQuantity({
        perOrder: Number.isInteger(perOrder) && perOrder >= 1 ? perOrder : 1,
        perItem: form.value.perItem,
        perUserLimit: form.value.perUserLimit !== '' && Number.isInteger(perUserLimit) && perUserLimit >= 1 ? perUserLimit : null,
    })
})
const kitOptions = computed(() => props.kits.map(kit => ({ value: kit.slug, label: kit.title })))

const listings = ref<Listing[]>([])
const listingsLoading = ref(false)
const listingsLoaded = ref(false)
const listingById = computed(() => new Map(listings.value.map(listing => [listing.id, listing])))
// 清單載入成功才判斷失效：已刪除，或不是上架中（前台不會宣傳）
function listingIssue(id: number): string | null {
    if (!listingsLoaded.value) return null
    const listing = listingById.value.get(id)
    if (!listing) return '已刪除'
    if (listing.status !== ListingStatus.上架中) return ListingStatus[listing.status]
    return null
}
function listingLabel(id: number): string {
    const listing = listingById.value.get(id)
    const issue = listingIssue(id)
    return `#${id} ${listing ? getListingTitle(listing) : ''}${issue ? `（${issue}）` : ''}`.trim()
}
// 選單只列上架中的商品，已選的失效商品也放進去讓站長可以取消
const listingOptions = computed(() => {
    const active = listings.value
        .filter(listing => listing.status === ListingStatus.上架中)
        .map(listing => ({ value: listing.id, label: `#${listing.id} ${getListingTitle(listing)}` }))
    const stale = form.value.listingIds.filter(id => !active.some(option => option.value === id)).map(id => ({ value: id, label: listingLabel(id) }))
    return [...active, ...stale]
})
const hasStale = computed(() => form.value.listingIds.some(id => listingIssue(id)))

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

const { submitting, submit } = useSubmitting(save)
async function save() {
    const { startDate, endDate, ...rest } = form.value
    const parsed = parseKitCampaignInput({ ...rest, ...toCouponPeriod(startDate, endDate) })
    formError.value = parsed.error ?? ''
    if (parsed.error !== undefined) return
    setLoadingState(true)
    const saved = props.source ? await updateKitCampaign(props.source.id, parsed.data) : await createKitCampaign(parsed.data)
    setLoadingState(false)
    if (!saved) return
    emit('saved', saved)
    sendToast({ title: props.source ? '已儲存活動' : '已新增活動', color: 'green', icon: 'i-heroicons-information-circle' })
    isOpen.value = false
}
</script>
