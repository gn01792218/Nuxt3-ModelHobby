<template>
    <FormModal
        v-model="isOpen"
        :title="source ? '編輯加購活動' : '新增加購活動'"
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
                <MyFormGroup :label="`名稱（只有你看得到，最多 ${ADD_ON_NAME_MAX_LENGTH} 字）`">
                    <MyInput v-model="form.name" :maxlength="ADD_ON_NAME_MAX_LENGTH" placeholder="例如：鋼彈新年加購" />
                </MyFormGroup>
                <MyFormGroup :label="`買家看到的名稱（最多 ${ADD_ON_TITLE_MAX_LENGTH} 字）`">
                    <MyInput v-model="form.title" :maxlength="ADD_ON_TITLE_MAX_LENGTH" placeholder="例如：鋼彈加購專區" />
                </MyFormGroup>
                <MyFormGroup :label="`說明（選填，買家看得到，最多 ${ADD_ON_DESCRIPTION_MAX_LENGTH} 字）`" class="sm:col-span-full">
                    <UTextarea v-model="form.description" :rows="2" autoresize :maxlength="ADD_ON_DESCRIPTION_MAX_LENGTH" />
                </MyFormGroup>
                <UCheckbox v-model="form.isActive" label="啟用" class="sm:col-span-full" />
            </FormSection>

            <FormSection title="期間與條件">
                <DateField v-model="form.startDate" label="開始日（選填）" />
                <DateField v-model="form.endDate" label="結束日（選填，用到當天結束）" />
                <MyFormGroup label="活動商品最低金額（活動商品原價小計，NT$，選填）">
                    <MyInput v-model="form.minMainAmount" type="number" inputmode="numeric" min="0" placeholder="不限" />
                </MyFormGroup>
            </FormSection>

            <FormSection title="活動商品" hint="買家購物車裡有任一件活動商品，就能用加購價買下方的加購品" :columns="1">
                <MyFormGroup label="活動商品">
                    <USelectMenu v-model="form.mainListingIds" :options="mainOptions" value-attribute="value" option-attribute="label" multiple searchable searchable-placeholder="輸入商品名稱或編號" placeholder="請選擇" aria-label="活動商品" :loading="listingsLoading">
                        <template #label>{{ form.mainListingIds.length ? `已選 ${form.mainListingIds.length} 個` : '請選擇' }}</template>
                        <template #option-empty="{ query }">找不到「{{ query }}」</template>
                    </USelectMenu>
                </MyFormGroup>
                <ul v-if="form.mainListingIds.length" class="flex flex-wrap gap-1">
                    <li v-for="id in form.mainListingIds" :key="id" class="rounded px-2 py-0.5 text-xs" :class="listingIssue(id) ? 'bg-acent-100 text-acent-800 dark:bg-acent-900 dark:text-acent-200' : 'bg-steel-200 text-steel-700 dark:bg-steel-800 dark:text-steel-200'">
                        {{ listingLabel(id) }}
                    </li>
                </ul>
            </FormSection>

            <FormSection title="加購品" hint="加購價要低於商品目前售價；可加購件數是每件活動商品可用加購價買幾件" :columns="1">
                <div v-for="(item, index) in form.items" :key="index" class="space-y-2 rounded-md bg-white p-3 ring-1 ring-steel-200 dark:bg-steel-950 dark:ring-steel-700">
                    <div class="flex items-start gap-2">
                        <MyFormGroup :label="`加購品 ${index + 1}`" class="min-w-0 flex-1">
                            <USelectMenu v-model="item.listingId" :options="itemOptions" value-attribute="value" option-attribute="label" searchable searchable-placeholder="輸入商品名稱或編號" placeholder="請選擇" :aria-label="`加購品 ${index + 1}`" :loading="listingsLoading">
                                <template #label>{{ item.listingId ? listingLabel(item.listingId) : '請選擇' }}</template>
                                <template #option-empty="{ query }">找不到「{{ query }}」</template>
                            </USelectMenu>
                        </MyFormGroup>
                        <UButton class="mt-6 shrink-0" size="sm" color="gray" variant="ghost" icon="i-heroicons-trash" :aria-label="`移除加購品 ${index + 1}`" @click="form.items.splice(index, 1)" />
                    </div>
                    <div class="grid grid-cols-2 gap-3">
                        <MyFormGroup label="加購價（NT$）">
                            <MyInput v-model="item.price" type="number" inputmode="numeric" min="1" />
                        </MyFormGroup>
                        <MyFormGroup label="每件活動商品可加購">
                            <MyInput v-model="item.limitPerMain" type="number" inputmode="numeric" min="1" :max="ADD_ON_LIMIT_MAX" />
                        </MyFormGroup>
                    </div>
                    <p v-if="itemHint(item)" class="text-xs" :class="itemHint(item)!.warn ? 'text-acent-700 dark:text-acent-300' : 'text-steel-600 dark:text-steel-300'">{{ itemHint(item)!.text }}</p>
                </div>
                <UButton class="justify-self-start" size="sm" color="gray" icon="i-heroicons-plus" label="新增加購品" :disabled="form.items.length >= ADD_ON_ITEM_MAX" @click="addItem" />
            </FormSection>
            <p v-if="hasStale" class="text-xs text-acent-700 dark:text-acent-300" role="note">標示為已下架、已售完或已刪除的商品前台不會顯示，建議移除或換成其他商品。</p>
        </div>
    </FormModal>
</template>

<script setup lang="ts">
import useAddOnAPI from '~/composables/api/useAddOnAPI'
import useShopAPI from '~/composables/api/useShopAPI'
import type { AdminAddOnPromotion } from '~/types/addOn'
import { ListingStatus, type Listing } from '~/types/shop'
import { useMyModelStore } from '~/store/useMyModelStore'
import {
    ADD_ON_DESCRIPTION_MAX_LENGTH, ADD_ON_ITEM_MAX, ADD_ON_LIMIT_MAX, ADD_ON_NAME_MAX_LENGTH, ADD_ON_TITLE_MAX_LENGTH, parseAddOnPromotionInput,
} from '~/utils/addOn'
import { fromCouponPeriod, toCouponPeriod } from '~/utils/coupon'
import { getListingTitle } from '~/utils/shopListing'

// 新增／編輯加購活動：source 有值為編輯；編輯的是複本，儲存成功才交給父層更新列表
const props = defineProps<{ source: AdminAddOnPromotion | null }>()
const emit = defineEmits<{ saved: [promotion: AdminAddOnPromotion] }>()
const isOpen = defineModel<boolean>({ default: false })

const { createAddOn, updateAddOn } = useAddOnAPI()
const { getAdminListings } = useShopAPI()
const { setLoadingState } = useMyModelStore()
const { sendToast } = useMyToast()

type ItemForm = { listingId: number | undefined, price: number | string | null, limitPerMain: number | string | null }
function createForm(source: AdminAddOnPromotion | null) {
    const period = fromCouponPeriod(source?.startsAt ?? null, source?.endsAt ?? null)
    return {
        name: source?.name ?? '',
        title: source?.title ?? '',
        description: source?.description ?? '',
        isActive: source?.isActive ?? true,
        startDate: period.startDate,
        endDate: period.endDate,
        minMainAmount: source?.minMainAmount || null as number | null,
        mainListingIds: [...(source?.mainListingIds ?? [])],
        items: (source?.items ?? []).map(item => ({ ...item })) as ItemForm[],
    }
}
const form = ref(createForm(null))
const { isDirty, markClean } = useFormDirty(() => form.value)
const formError = ref('')

const listings = ref<Listing[]>([])
const listingsLoading = ref(false)
const listingsLoaded = ref(false)
const listingById = computed(() => new Map(listings.value.map(listing => [listing.id, listing])))
// 清單載入成功才判斷失效：已刪除，或不是上架中（前台與計價不會用到）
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
const baseOptions = computed(() => listings.value
    .filter(listing => listing.status === ListingStatus.上架中)
    .map(listing => ({ value: listing.id, label: `#${listing.id} ${getListingTitle(listing)}（NT$ ${listing.price.toLocaleString('en-US')}）` })))
function withStale(ids: number[]) {
    const stale = ids.filter(id => !baseOptions.value.some(option => option.value === id)).map(id => ({ value: id, label: listingLabel(id) }))
    return [...baseOptions.value, ...stale]
}
const mainOptions = computed(() => withStale(form.value.mainListingIds))
const itemOptions = computed(() => withStale(form.value.items.flatMap(item => item.listingId ? [item.listingId] : [])))
const hasStale = computed(() => [...form.value.mainListingIds, ...form.value.items.map(item => item.listingId)].some(id => id && listingIssue(id)))

// 加購品下方的提示：目前售價與省多少；加購價不低於售價時警告（儲存時 server 也會擋）
function itemHint(item: ItemForm): { text: string, warn: boolean } | null {
    if (!item.listingId) return null
    const listing = listingById.value.get(item.listingId)
    if (!listing) return listingsLoaded.value ? { text: '這個商品已被刪除', warn: true } : null
    const price = Number(item.price)
    if (!Number.isInteger(price) || price <= 0) return { text: `目前售價 NT$ ${listing.price.toLocaleString('en-US')}`, warn: false }
    if (price >= listing.price) return { text: `加購價必須低於目前售價 NT$ ${listing.price.toLocaleString('en-US')}`, warn: true }
    return { text: `目前售價 NT$ ${listing.price.toLocaleString('en-US')}，買家省 NT$ ${(listing.price - price).toLocaleString('en-US')}`, warn: false }
}

function addItem() {
    form.value.items.push({ listingId: undefined, price: null, limitPerMain: 1 })
}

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
    if (!form.value.items.length) addItem()
    formError.value = ''
    markClean()
    loadListings()
})

function buildPayload() {
    const { startDate, endDate, ...rest } = form.value
    return { ...rest, ...toCouponPeriod(startDate, endDate) }
}

const { submitting, submit } = useSubmitting(save)
async function save() {
    const parsed = parseAddOnPromotionInput(buildPayload())
    formError.value = parsed.error ?? ''
    if (parsed.error !== undefined) return
    setLoadingState(true)
    const saved = props.source ? await updateAddOn(props.source.id, parsed.data) : await createAddOn(parsed.data)
    setLoadingState(false)
    if (!saved) return
    emit('saved', saved)
    sendToast({ title: props.source ? '已儲存加購活動' : '已新增加購活動', color: 'green', icon: 'i-heroicons-information-circle' })
    isOpen.value = false
}
</script>
