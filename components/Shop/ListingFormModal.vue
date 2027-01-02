<template>
    <FormModal
        v-model="isOpen"
        size="lg"
        :title="isEdit ? '編輯商品' : '上架商品'"
        :subtitle="`${source.model.name_zh}（購買紀錄 #${source.purchaseInfo.id}，目前 ${getStatusLabel(source.purchaseInfo.status)} ${source.purchaseInfo.amount} 件）`"
        icon="i-heroicons-building-storefront"
        :submit-label="isEdit ? '儲存' : '上架'"
        :submit-disabled="imgList.compressing.value"
        :busy="submitting"
        :dirty="isDirty"
        @submit="submit"
    >
        <FormSection title="銷售">
            <MyFormGroup label="商品標題" class="sm:col-span-full">
                <MyInput v-model="form.title" :placeholder="`留空顯示「${getModelDisplayName(source.model)}」`" />
            </MyFormGroup>
            <MyFormGroup label="售價（台幣）">
                <MyInput v-model="form.price" type="number" placeholder="售價" />
                <p class="mt-1 text-xs text-steel-600 dark:text-steel-300"><ShopPurchaseCostHint :purchase-info-id="source.purchaseInfo.id" /></p>
            </MyFormGroup>
            <MyFormGroup :label="`數量（最多 ${source.purchaseInfo.amount}）`">
                <MyInput v-model="form.quantity" type="number" placeholder="數量" />
            </MyFormGroup>
            <MyFormGroup label="回饋模幣（每件）">
                <MyInput v-model="coinRewardInput" type="number" :placeholder="coinRewardPlaceholder" />
                <p class="mt-1 text-xs text-steel-600 dark:text-steel-300">填 0 不回饋；訂單完成後入帳</p>
            </MyFormGroup>
            <MyFormGroup label="狀態">
                <MySelect v-model="form.status" :options="statusOptions" option-attribute="label" value-attribute="value" />
            </MyFormGroup>
            <div class="space-y-2 sm:col-span-full">
                <UCheckbox v-model="form.meetupOnly" label="僅限面交（尺寸超過超商限制）" />
                <UCheckbox v-model="form.alsoOnShopee" label="同時掛在蝦皮（有人下單時提醒下架蝦皮）" />
            </div>
            <MyFormGroup v-if="form.alsoOnShopee" label="蝦皮售價（台幣，留空依加價規則）" class="sm:col-span-full">
                <MyInput v-model="shopeePriceInput" type="number" :placeholder="shopeePricePlaceholder" />
                <p class="mt-1 text-xs text-steel-600 dark:text-steel-300">加價規則：{{ describePriceRule(priceRule) }}（在「賣場設定 → 蝦皮匯出設定」修改）；蝦皮售價較高時，本站商品頁會顯示比價。</p>
            </MyFormGroup>
        </FormSection>
        <FormSection title="說明" :columns="1">
            <MyFormGroup :label="`商品狀況（${getStatusLabel(source.purchaseInfo.status)}，在「賣場設定」修改）`">
                <RichTextViewer v-if="conditionText" :content="conditionText" class="text-sm text-steel-600 dark:text-steel-300" />
                <p v-else class="text-sm text-steel-600 dark:text-steel-300">尚未設定，商品頁不會顯示商品狀況</p>
            </MyFormGroup>
            <MyFormGroup label="商品描述">
                <ShopTemplateInsertBar @insert="(content) => descriptionEditor?.insertContent(content)" />
                <RichTextEditor ref="descriptionEditor" v-model="form.description" :model-id="source.model.id" @image-uploaded="onDescriptionImageUploaded" />
            </MyFormGroup>
        </FormSection>
        <FormSection title="實拍照" hint="未上傳時使用模型完成照／主圖" :columns="1">
            <WatermarkImageList :list="imgList" />
            <!-- 沒實拍照時用購買紀錄對應的完成照；還沒對應時提醒並可直接選（選了立即生效，不用等儲存） -->
            <div v-if="suggestFinishInfoLink" class="space-y-1 rounded-md p-3 ring-1 ring-acent-300 dark:ring-acent-700">
                <p class="text-xs text-acent-600 dark:text-acent-300">這筆購買紀錄還沒對應完成資訊，沒上傳實拍照時商品圖只會顯示模型主圖</p>
                <ModelDetialPurchaseInfoFinishInfoLinkSelect
                    :purchase-info-id="source.purchaseInfo.id"
                    :linked-finish-info-id="null"
                    :finish-infos="source.model.finish_infos!"
                    @linked="(finishInfo) => emit('finishInfoLinked', finishInfo)"
                />
            </div>
        </FormSection>
        <FormSection title="YouTube 影片" hint="未加入時使用對應完成資訊的影片" :columns="1">
            <VideoLinksInput v-model="form.videos" />
        </FormSection>
    </FormModal>
</template>

<script setup lang="ts">
import useShopAPI from "~/composables/api/useShopAPI"
import { ListingStatus, SalesPlatform, type LinkedFinishInfo, type Listing, type ListingFormRequest, type ListingFormSource } from "~/types/shop"
import { StorageBucket } from "~/types/storage"
import { getStatusLabel } from "~/utils/modelStatus"
import useWatermarkImageList from "~/composables/useWatermarkImageList"

const props = defineProps<{
    source: ListingFormSource
}>()
const emit = defineEmits<{
    saved: [listing: Listing]
    finishInfoLinked: [finishInfo: LinkedFinishInfo | null] //由父層同步本地的完成資訊與商品資料
}>()
const isOpen = defineModel<boolean>({ default: false })

const { addListing, updateListing } = useShopAPI()
const { sendToast } = useMyToast()

const isEdit = computed(() => !!props.source.listing)

//已售完的商品編輯時保留原狀態（選單多一個已售完），避免只改描述就被重新上架
const statusOptions = computed(() => [
    { value: ListingStatus.上架中, label: '上架中' },
    { value: ListingStatus.已下架, label: '已下架' },
    ...(props.source.listing?.status === ListingStatus.已售完 ? [{ value: ListingStatus.已售完, label: '已售完' }] : []),
])

const form = ref<ListingFormRequest>(buildForm())

//蝦皮售價：輸入框保留字串，留空代表依加價規則計算；提示文字顯示依目前售價算出的蝦皮售價
const { priceRule, loadSetting: loadShopeeSetting } = useShopeeExportSetting()
const shopeePriceInput = ref<number | string>('')
const shopeePricePlaceholder = computed(() => {
    const price = Number(form.value.price)
    if (!Number.isInteger(price) || price <= 0) return '留空依加價規則計算'
    return `留空為 NT$ ${getPlatformPrice({ price, shopeePrice: null }, SalesPlatform.蝦皮, priceRule.value).toLocaleString('en-US')}`
})
//回饋模幣：輸入框保留字串，留空代表依全站回饋比例；提示文字顯示依目前售價算出的枚數
const { siteSettings } = useSiteSettings()
const coinRewardInput = ref<number | string>('')
const coinRewardPlaceholder = computed(() => getCoinRewardPlaceholder(form.value.price, siteSettings.value.coinRewardPercent))
//實拍照：可逐張加浮水印（既有的圖也能補加），送出時才上傳
const imgList = useWatermarkImageList({ bucket: StorageBucket.model_finish_info_images, fileNameTitle: 'shop_listing_img' })
const submitting = ref(false)
const suggestFinishInfoLink = computed(() =>
    !!props.source.model.finish_infos && shouldSuggestFinishInfoLink(imgList.items.value.length > 0, getPurchaseInfoFinishInfoId(props.source.purchaseInfo), props.source.model.finish_infos)
)

//常用訊息範本：點選後複製一份內容插入描述游標位置
const descriptionEditor = ref<{ insertContent: (html: string) => void } | null>(null)
onMounted(() => {
    loadConditionTexts()
    loadShopeeSetting()
})

//商品狀況文字依購買紀錄狀態帶入，只能在賣場設定修改
const { loadConditionTexts, getConditionText } = useListingConditionTexts()
const conditionText = computed(() => getConditionText(props.source.purchaseInfo.status))

//有修改時點外面不會關閉，改為確認是否放棄（FormModal）
const { isDirty, markClean } = useFormDirty(() => [form.value, shopeePriceInput.value, coinRewardInput.value, imgList.dirtyState.value])

//描述插圖的孤兒檔清理：關閉時保留的描述＝取消/失敗時原描述、儲存成功時新描述
const { reset: resetDescriptionImgs, onImageUploaded: onDescriptionImageUploaded, cleanup: cleanupDescriptionImgs } = useDescriptionImageCleanup()
let keptDescription: string | null | undefined = null

//父層常在設定 source 的同時打開彈窗（元件掛載時就已是開啟狀態），需要 immediate 才會帶入既有資料
watch(() => [props.source, isOpen.value], () => {
    if (!isOpen.value) return cleanupDescriptionImgs(keptDescription)
    form.value = buildForm()
    shopeePriceInput.value = props.source.listing?.shopeePrice ?? ''
    coinRewardInput.value = props.source.listing?.coinReward ?? ''
    keptDescription = props.source.listing?.description
    resetDescriptionImgs(keptDescription)
    imgList.setExisting(props.source.listing?.imgs)
    markClean()
}, { immediate: true })

function buildForm(): ListingFormRequest {
    const listing = props.source.listing
    return {
        purchaseInfoId: props.source.purchaseInfo.id,
        title: listing?.title ?? '',
        price: listing?.price ?? 0,
        shopeePrice: listing?.shopeePrice ?? null,
        coinReward: listing?.coinReward ?? null,
        quantity: listing?.quantity ?? props.source.purchaseInfo.amount,
        description: listing?.description ?? '',
        imgs: listing?.imgs ?? [],
        videos: [...(listing?.videos ?? [])],
        meetupOnly: listing?.meetupOnly ?? false,
        alsoOnShopee: listing?.alsoOnShopee ?? false,
        status: listing?.status ?? ListingStatus.上架中,
    }
}

async function submit() {
    const payload: ListingFormRequest = {
        ...form.value,
        price: Number(form.value.price),
        //沒勾同時掛蝦皮時保留原本手填的蝦皮售價，之後重新勾選不用再填
        shopeePrice: form.value.alsoOnShopee ? parsePlatformPriceInput(shopeePriceInput.value) : form.value.shopeePrice,
        quantity: Number(form.value.quantity),
        coinReward: parseCoinRewardInput(coinRewardInput.value),
    }
    const error = validateListingInput(payload, props.source.purchaseInfo, props.source.listing?.reserved ?? 0)
    if (error) return sendToast({ title: '無法儲存', description: error, color: 'red' })

    submitting.value = true
    let imgResult
    try {
        imgResult = await imgList.upload(props.source.model.id)
    } catch (error) {
        submitting.value = false
        return sendToast({ title: '實拍照上傳失敗', description: (error as Error).message || '請稍後再試', color: 'red' })
    }
    payload.imgs = imgResult.urls

    const listing = isEdit.value
        ? await updateListing(props.source.listing!.id, payload)
        : await addListing(payload)
    submitting.value = false

    if (!listing) {
        //儲存失敗時清掉剛上傳的圖片，避免 R2 留下孤兒檔
        imgList.discard(imgResult)
        return
    }
    //儲存成功才刪掉被移除與被浮水印版本取代的實拍照；描述圖片改以新描述為準，在關閉彈窗時清掉沒被引用的
    imgList.commit(imgResult)
    keptDescription = listing.description

    sendToast({ title: isEdit.value ? '已儲存' : '已上架', color: 'green', icon: 'i-heroicons-information-circle' })
    emit('saved', listing)
    isOpen.value = false
}
</script>
