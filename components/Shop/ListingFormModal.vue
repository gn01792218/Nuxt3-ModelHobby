<template>
    <FormModal v-slot="{ requestClose }" v-model="isOpen" :busy="submitting" :dirty="isDirty">
        <div class="p-4 space-y-3">
            <h2 class="text-lg font-bold">{{ isEdit ? '編輯商品' : '上架商品' }}</h2>
            <p class="text-sm text-steel-500">
                {{ source.model.name_zh }}（購買紀錄 #{{ source.purchaseInfo.id }}，目前 {{ getStatusLabel(source.purchaseInfo.status) }} {{ source.purchaseInfo.amount }} 件）
            </p>
            <MyFormGroup label="商品標題">
                <MyInput v-model="form.title" :placeholder="`留空顯示「${getModelDisplayName(source.model)}」`" />
            </MyFormGroup>
            <div class="flex gap-2">
                <MyFormGroup label="售價（台幣）" class="flex-1">
                    <MyInput v-model="form.price" type="number" placeholder="售價" />
                    <p v-if="purchasePriceTWD !== null" class="mt-1 text-xs text-steel-500">購買價格：約 NT$ {{ purchasePriceTWD.toLocaleString('en-US') }} / 件</p>
                </MyFormGroup>
                <MyFormGroup :label="`數量（最多 ${source.purchaseInfo.amount}）`" class="flex-1">
                    <MyInput v-model="form.quantity" type="number" placeholder="數量" />
                </MyFormGroup>
            </div>
            <MyFormGroup :label="`商品狀況（${getStatusLabel(source.purchaseInfo.status)}，在「上架基礎設置」修改）`">
                <RichTextViewer v-if="conditionText" :content="conditionText" class="text-sm text-steel-500" />
                <p v-else class="text-sm text-steel-400">尚未設定，商品頁不會顯示商品狀況</p>
            </MyFormGroup>
            <MyFormGroup label="商品描述">
                <ShopTemplateInsertBar @insert="(content) => descriptionEditor?.insertContent(content)" />
                <RichTextEditor ref="descriptionEditor" v-model="form.description" :model-id="source.model.id" @image-uploaded="onDescriptionImageUploaded" />
            </MyFormGroup>
            <MyFormGroup label="實拍照（未上傳時使用模型完成照/主圖）">
                <input type="file" accept="image/*" multiple @change="handleSelectImgs">
                <div class="mt-2 flex flex-wrap gap-2">
                    <div v-for="(img, index) in previewImgs" :key="img" class="relative">
                        <NuxtImg :modifiers="{rotate: null}" format="webp" width="120" :src="img" alt="實拍照預覽" />
                        <UButton class="absolute top-1 right-1" icon="i-heroicons-trash-solid" size="2xs" color="red" @click="removeImg(index)" />
                    </div>
                </div>
                <!-- 沒實拍照時用購買紀錄對應的完成照；還沒對應時提醒並可直接選（選了立即生效，不用等儲存） -->
                <div v-if="suggestFinishInfoLink" class="mt-2 space-y-1 rounded bg-steel-900/60 p-2">
                    <p class="text-xs text-acent-300">這筆購買紀錄還沒對應完成資訊，沒上傳實拍照時商品圖只會顯示模型主圖</p>
                    <ModelDetialPurchaseInfoFinishInfoLinkSelect
                        :purchase-info-id="source.purchaseInfo.id"
                        :linked-finish-info-id="null"
                        :finish-infos="source.model.finish_infos!"
                        @linked="(finishInfo) => emit('finishInfoLinked', finishInfo)"
                    />
                </div>
            </MyFormGroup>
            <MyFormGroup label="YouTube 影片（未加入時使用對應完成資訊的影片）">
                <VideoLinksInput v-model="form.videos" />
            </MyFormGroup>
            <UCheckbox v-model="form.meetupOnly" label="僅限面交（尺寸超過超商限制）" />
            <UCheckbox v-model="form.alsoOnShopee" label="同時掛在蝦皮（有人下單時提醒下架蝦皮）" />
            <MyFormGroup v-if="form.alsoOnShopee" label="蝦皮售價（台幣，留空依加價規則）">
                <MyInput v-model="shopeePriceInput" type="number" :placeholder="shopeePricePlaceholder" />
                <p class="mt-1 text-xs text-steel-500">加價規則：{{ describePriceRule(priceRule) }}（在「上架基礎設置 → 蝦皮匯出設定」修改）；蝦皮售價較高時，本站商品頁會顯示比價。</p>
            </MyFormGroup>
            <MyFormGroup label="狀態">
                <MySelect v-model="form.status" :options="statusOptions" option-attribute="label" value-attribute="value" />
            </MyFormGroup>
            <div class="flex justify-end gap-3 pt-2">
                <UButton label="取消" color="gray" variant="outline" :disabled="submitting" @click="requestClose" />
                <UButton :label="isEdit ? '儲存' : '上架'" color="primary" :loading="submitting" @click="submit" />
            </div>
        </div>
    </FormModal>
</template>

<script setup lang="ts">
import useShopAPI from "~/composables/api/useShopAPI"
import { ListingStatus, SalesPlatform, type Listing, type ListingFormRequest, type ListingFormSource } from "~/types/shop"
import { StorageBucket } from "~/types/storage"
import { getStatusLabel } from "~/utils/modelStatus"

const props = defineProps<{
    source: ListingFormSource
}>()
const emit = defineEmits<{
    saved: [listing: Listing]
    finishInfoLinked: [finishInfo: { id: number, gallery: string[] } | null] //由父層同步本地的完成資訊與商品資料
}>()
const isOpen = defineModel<boolean>({ default: false })

const { addListing, updateListing } = useShopAPI()
const { handleUploadMutipleImgs } = useUploadImage()
const { uploadMultipleImagesToS3, processRemoveFinishInfoImgs } = useS3()
const { getModelFinishImagePublicUrl } = useMyModelImg()
const { sendToast } = useMyToast()

const isEdit = computed(() => !!props.source.listing)

//已售完的商品編輯時保留原狀態（選單多一個已售完），避免只改描述就被重新上架
const statusOptions = computed(() => [
    { value: ListingStatus.上架中, label: '上架中' },
    { value: ListingStatus.已下架, label: '已下架' },
    ...(props.source.listing?.status === ListingStatus.已售完 ? [{ value: ListingStatus.已售完, label: '已售完' }] : []),
])

//售價欄下方提示該購買紀錄的單件購買價格（換算台幣、四捨五入）
const { getPurchaseUnitPriceTWD } = usePurchaseUnitPrice()
const purchasePriceTWD = computed(() => {
    const price = getPurchaseUnitPriceTWD(props.source.purchaseInfo.id)
    return price === null ? null : Math.round(price)
})
const form = ref<ListingFormRequest>(buildForm())

//蝦皮售價：輸入框保留字串，留空代表依加價規則計算；提示文字顯示依目前售價算出的蝦皮售價
const { priceRule, loadSetting: loadShopeeSetting } = useShopeeExportSetting()
const shopeePriceInput = ref<number | string>('')
const shopeePricePlaceholder = computed(() => {
    const price = Number(form.value.price)
    if (!Number.isInteger(price) || price <= 0) return '留空依加價規則計算'
    return `留空為 NT$ ${getPlatformPrice({ price, shopeePrice: null }, SalesPlatform.蝦皮, priceRule.value).toLocaleString('en-US')}`
})
const keptImgs = ref<string[]>([]) //既有實拍照（DB 路徑）
const newImgFiles = ref<File[]>([])
const previewImgs = ref<string[]>([]) //前段對應 keptImgs，後段對應 newImgFiles
const removedImgs = ref<string[]>([])
const submitting = ref(false)
const suggestFinishInfoLink = computed(() =>
    !!props.source.model.finish_infos && shouldSuggestFinishInfoLink(previewImgs.value.length > 0, getPurchaseInfoFinishInfoId(props.source.purchaseInfo), props.source.model.finish_infos)
)

//常用訊息範本：點選後複製一份內容插入描述游標位置
const descriptionEditor = ref<{ insertContent: (html: string) => void } | null>(null)
onMounted(() => {
    loadConditionTexts()
    loadShopeeSetting()
})

//商品狀況文字依購買紀錄狀態帶入，只能在上架基礎設置修改
const { loadConditionTexts, getConditionText } = useListingConditionTexts()
const conditionText = computed(() => getConditionText(props.source.purchaseInfo.status))

//有修改時點外面不會關閉，改為確認是否放棄（FormModal）
const { isDirty, markClean } = useFormDirty(() => [form.value, shopeePriceInput.value, newImgFiles.value, removedImgs.value])

//描述插圖的孤兒檔清理：關閉時保留的描述＝取消/失敗時原描述、儲存成功時新描述
const { reset: resetDescriptionImgs, onImageUploaded: onDescriptionImageUploaded, cleanup: cleanupDescriptionImgs } = useDescriptionImageCleanup()
let keptDescription: string | null | undefined = null

//父層常在設定 source 的同時打開彈窗（元件掛載時就已是開啟狀態），需要 immediate 才會帶入既有資料
watch(() => [props.source, isOpen.value], () => {
    if (!isOpen.value) return cleanupDescriptionImgs(keptDescription)
    form.value = buildForm()
    shopeePriceInput.value = props.source.listing?.shopeePrice ?? ''
    keptDescription = props.source.listing?.description
    resetDescriptionImgs(keptDescription)
    keptImgs.value = [...(props.source.listing?.imgs ?? [])]
    previewImgs.value = keptImgs.value.map(img => getModelFinishImagePublicUrl(img))
    newImgFiles.value = []
    removedImgs.value = []
    markClean()
}, { immediate: true })

function buildForm(): ListingFormRequest {
    const listing = props.source.listing
    return {
        purchaseInfoId: props.source.purchaseInfo.id,
        title: listing?.title ?? '',
        price: listing?.price ?? 0,
        shopeePrice: listing?.shopeePrice ?? null,
        quantity: listing?.quantity ?? props.source.purchaseInfo.amount,
        description: listing?.description ?? '',
        imgs: listing?.imgs ?? [],
        videos: [...(listing?.videos ?? [])],
        meetupOnly: listing?.meetupOnly ?? false,
        alsoOnShopee: listing?.alsoOnShopee ?? false,
        status: listing?.status ?? ListingStatus.上架中,
    }
}

async function handleSelectImgs(e: Event) {
    const files = await handleUploadMutipleImgs(e, previewImgs)
    if (files) newImgFiles.value.push(...files)
    ;(e.target as HTMLInputElement).value = ''
}

function removeImg(index: number) {
    previewImgs.value.splice(index, 1)
    if (index < keptImgs.value.length) {
        removedImgs.value.push(...keptImgs.value.splice(index, 1))
        return
    }
    newImgFiles.value.splice(index - keptImgs.value.length, 1)
}

async function submit() {
    const payload: ListingFormRequest = {
        ...form.value,
        price: Number(form.value.price),
        //沒勾同時掛蝦皮時保留原本手填的蝦皮售價，之後重新勾選不用再填
        shopeePrice: form.value.alsoOnShopee ? parsePlatformPriceInput(shopeePriceInput.value) : form.value.shopeePrice,
        quantity: Number(form.value.quantity),
    }
    const error = validateListingInput(payload, props.source.purchaseInfo, props.source.listing?.reserved ?? 0)
    if (error) return sendToast({ title: '無法儲存', description: error, color: 'red' })

    submitting.value = true
    let uploaded: string[] = []
    try {
        uploaded = await uploadMultipleImagesToS3(newImgFiles.value, {
            bucketName: StorageBucket.model_finish_info_images,
            modelId: props.source.model.id,
            fileNameTitle: 'shop_listing_img',
        })
    } catch {
        submitting.value = false
        return sendToast({ title: '實拍照上傳失敗', description: '請稍後再試', color: 'red' })
    }
    payload.imgs = [...keptImgs.value, ...uploaded]

    const listing = isEdit.value
        ? await updateListing(props.source.listing!.id, payload)
        : await addListing(payload)
    submitting.value = false

    if (!listing) {
        //儲存失敗時清掉剛上傳的圖片，避免 R2 留下孤兒檔
        processRemoveFinishInfoImgs(uploaded, [])
        return
    }
    //儲存成功才刪掉被移除的實拍照；描述圖片改以新描述為準，在關閉彈窗時清掉沒被引用的
    processRemoveFinishInfoImgs(removedImgs.value, [])
    keptDescription = listing.description

    sendToast({ title: isEdit.value ? '已儲存' : '已上架', color: 'green', icon: 'i-heroicons-information-circle' })
    emit('saved', listing)
    isOpen.value = false
}
</script>
