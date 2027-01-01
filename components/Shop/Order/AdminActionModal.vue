<template>
    <FormModal
        v-model="isOpen"
        :title="action ? getOwnerActionLabel(order, action) : ''"
        :subtitle="`訂單 ${order.orderNo}`"
        :description="description"
        :icon="config.icon"
        :submit-label="action ? getOwnerActionLabel(order, action) : '確定'"
        size="sm"
        :error="formError"
        :busy="submitting"
        :dirty="isDirty"
        @submit="submit"
    >
        <template v-if="action === OrderAction.提供賣場連結" #footer-start>
            <UButton color="gray" variant="ghost" icon="i-heroicons-clipboard-document" label="複製開賣場資料" @click="copyText(buildMyshipListingText(order))" />
        </template>
        <ul v-if="warnings.length" class="list-disc space-y-1 pl-5 text-sm text-acent-600 dark:text-acent-300">
            <li v-for="warning in warnings" :key="warning">{{ warning }}</li>
        </ul>
        <FormSection v-if="config.fields.length" :columns="1">
            <MyFormGroup v-if="config.fields.includes('myshipUrl')" :label="`賣貨便賣場連結（只接受 https://${MYSHIP_HOST}/ 開頭）`">
                <MyInput v-model="form.myshipUrl" type="url" :maxlength="MYSHIP_URL_MAX_LENGTH" :placeholder="`https://${MYSHIP_HOST}/...`" />
            </MyFormGroup>
            <MyFormGroup v-if="config.fields.includes('trackingNo')" :label="isMyship ? '寄件編號（選填，賣貨便會自己通知買家貨態）' : '寄件單號（分箱時多個以逗號分隔）'">
                <MyInput v-model="form.trackingNo" />
            </MyFormGroup>
            <MyFormGroup v-if="config.fields.includes('extraShippingFee')" :label="`追加運費（1～${EXTRA_SHIPPING_FEE_MAX}）`">
                <MyInput v-model="form.extraShippingFee" type="number" />
            </MyFormGroup>
            <MyFormGroup v-if="config.fields.includes('extraFeeNote')" label="追加原因（會顯示給買家）">
                <MyInput v-model="form.extraFeeNote" :maxlength="ORDER_TEXT_MAX_LENGTH" placeholder="例如：需分 2 箱寄送" />
            </MyFormGroup>
            <MyFormGroup v-if="config.fields.includes('meetupDate')" label="約定的面交時間">
                <MyInput v-model="form.meetupDate" type="datetime-local" />
            </MyFormGroup>
            <MyFormGroup v-if="config.fields.includes('meetupPlace')" label="約定的面交地點（會寄給買家並附地圖連結）">
                <MyInput v-model="form.meetupPlace" :maxlength="MEETUP_PLACE_MAX_LENGTH" placeholder="例如：台中車站前站 7-11" />
            </MyFormGroup>
            <MyFormGroup v-if="config.fields.includes('cancelReason')" label="原因（選填，會寄給買家）">
                <UTextarea v-model="form.cancelReason" :rows="2" autoresize :maxlength="ORDER_TEXT_MAX_LENGTH" />
            </MyFormGroup>
            <MyFormGroup v-if="config.fields.includes('adminNote')" label="站長備註（買家看不到）">
                <UTextarea v-model="form.adminNote" :rows="3" autoresize :maxlength="ORDER_TEXT_MAX_LENGTH" />
            </MyFormGroup>
        </FormSection>
    </FormModal>
</template>

<script setup lang="ts">
import useOrderAPI from "~/composables/api/useOrderAPI"
import { OrderAction, OrderStatus, type AdminOrder, type OrderActionRequest } from "~/types/order"
import { MYSHIP_HOST, SHOP_RULES } from "~/data/shop"
import { EXTRA_SHIPPING_FEE_MAX, MEETUP_PLACE_MAX_LENGTH, MYSHIP_URL_MAX_LENGTH, ORDER_TEXT_MAX_LENGTH, isDigitalOrder, isMyshipShipping } from "~/utils/order"

// 站長訂單動作的彈窗：依動作顯示說明與要填的欄位，送出後回傳更新後的訂單；檢查以 server 為準
type Field = 'myshipUrl' | 'trackingNo' | 'extraShippingFee' | 'extraFeeNote' | 'meetupDate' | 'meetupPlace' | 'cancelReason' | 'adminNote'
const props = defineProps<{
    order: AdminOrder
    action: OrderAction | null
}>()
const emit = defineEmits<{ done: [order: AdminOrder] }>()
const isOpen = defineModel<boolean>({ default: false })

const { runAdminOrderAction } = useOrderAPI()
const { sendToast } = useMyToast()
const { copyText } = useCopyText()

const money = (value: number) => `NT$ ${value.toLocaleString('en-US')}`
const isMyship = computed(() => isMyshipShipping(props.order.shippingMethod))
const soldNote = (order: AdminOrder) => {
    const deductions = [
        ...(order.items.some(item => item.addOnDiscount > 0) ? ['加購優惠'] : []),
        ...(order.items.some(item => item.discountShare > 0) ? ['分攤的優惠折抵'] : []),
    ]
    //數位套件沒有購買紀錄：確認後直接派發
    if (isDigitalOrder(order)) return '確認後套件會立刻派發到買家帳號並寄信通知，訂單直接完成（數位商品不可退款）。'
    return `確認後商品對應的購買紀錄會改成已賣出（通路：本站，賣價為下單單價${deductions.length ? `扣掉${deductions.join('與')}` : ''}），並通知買家。`
}
const ACTION_CONFIG: Partial<Record<OrderAction, { icon: string, fields: Field[], description: (order: AdminOrder) => string }>> = {
    [OrderAction.確認入帳]: {
        icon: 'i-heroicons-banknotes', fields: [],
        description: order => isMyshipShipping(order.shippingMethod)
            ? `請先到賣貨便確認買家已用線上付款付清 ${money(order.total)}（取貨付款的訂單不要按確認，請聯絡買家改用線上付款）。${soldNote(order)}`
            : `確認已收到 ${money(order.total - (order.extraFeePaid ? 0 : order.extraShippingFee))}（買家回報末五碼 ${order.transferLast5 ?? '未填'}、${formatOrderTime(order.transferAt)}）？${soldNote(order)}`,
    },
    [OrderAction.出貨]: {
        icon: 'i-heroicons-truck', fields: ['trackingNo'],
        //門市由買家手動填寫，寄件前提醒核對店號與店名是否相符，避免寄錯門市
        description: order => isMyshipShipping(order.shippingMethod)
            ? '請依賣貨便的出貨流程寄出（門市以買家在賣貨便選的為準），寄出後按確認會寄信通知買家。'
            : `寄件前請先在 ibon／FamiPort 輸入店號 ${order.cvsStoreId ?? '未填'}，確認顯示的門市是「${order.cvsStoreName ?? '未填'}」；對不上請先聯絡買家確認再寄出。填寫寄件單號後會寄信通知買家。`,
    },
    [OrderAction.標記到店]: {
        icon: 'i-heroicons-building-storefront', fields: [],
        description: order => `收到到店通知或查到貨態顯示已到「${order.cvsStoreName ?? '取件門市'}」後再按確認，會寄信提醒買家於 ${SHOP_RULES.cvsPickupDays} 天內取貨。`,
    },
    [OrderAction.面交完成]: { icon: 'i-heroicons-hand-raised', fields: [], description: () => '確認已完成面交交貨，訂單會標記為完成。' },
    [OrderAction.標記完成]: { icon: 'i-heroicons-check-circle', fields: [], description: () => '買家已取貨但沒有按「確認收貨」時，可手動把訂單標記為完成。' },
    [OrderAction.站長取消]: { icon: 'i-heroicons-x-circle', fields: ['cancelReason'], description: () => '取消後保留的商品會釋出，並寄信通知買家。' },
    [OrderAction.退款]: {
        icon: 'i-heroicons-arrow-uturn-left', fields: ['cancelReason'],
        description: () => '請先把款項退匯給買家再按確認（超商未取貨退回時扣除來回運費）。確認後已賣出的購買紀錄會還原成原本的狀態，商品數量加回，並寄信通知買家。',
    },
    [OrderAction.追加運費]: {
        icon: 'i-heroicons-plus-circle', fields: ['extraShippingFee', 'extraFeeNote'],
        description: order => order.status === OrderStatus.待付款
            ? '買家還沒匯款：追加運費會併入應付總額，匯款期限重新計算 24 小時。'
            : '買家已匯款：訂單會標記「待補運費」，買家補匯並由你確認後才能出貨。',
    },
    [OrderAction.確認補匯]: {
        icon: 'i-heroicons-banknotes', fields: [],
        description: order => `確認已收到追加運費 ${money(order.extraShippingFee)}（買家回報末五碼 ${order.extraTransferLast5 ?? '未回報'}）？`,
    },
    [OrderAction.約定面交]: {
        icon: 'i-heroicons-calendar-days', fields: ['meetupDate', 'meetupPlace'],
        description: order => order.meetupDate ? '修改後會寄「面交時間地點已更新」的信通知買家。' : '與買家約好時間和地點後填寫，會寄信通知買家。',
    },
    [OrderAction.提供賣場連結]: {
        icon: 'i-heroicons-link', fields: ['myshipUrl'],
        description: order => `請先在賣貨便開立賣場：應付金額 ${money(order.total)}（含運費${order.discount ? '、已扣優惠折抵' : ''}），付款方式只開線上付款、不要開取貨付款。貼上連結後會寄信給買家，並從現在起算 ${SHOP_RULES.paymentDeadlineHours} 小時付款期限${order.myshipUrl ? '（重新提供會以新連結為準、期限重新計算）' : ''}。`,
    },
    [OrderAction.站長備註]: { icon: 'i-heroicons-pencil-square', fields: ['adminNote'], description: () => '只有站長看得到。' },
}
const config = computed(() => (props.action && ACTION_CONFIG[props.action]) || { icon: 'i-heroicons-pencil-square', fields: [] as Field[], description: () => '' })
const description = computed(() => config.value.description(props.order))

// 需要特別提醒的情況：同時掛蝦皮的商品、取消已回報匯款的訂單
const warnings = computed(() => {
    const list: string[] = []
    const shopeeItems = props.order.items.filter(item => item.alsoOnShopee)
    if (shopeeItems.length && (props.action === OrderAction.確認入帳 || props.action === OrderAction.退款)) {
        list.push(`${shopeeItems.map(item => `「${item.title}」`).join('、')}同時掛在蝦皮，記得到蝦皮調整庫存`)
    }
    if (props.action === OrderAction.站長取消 && props.order.transferLast5) list.push('買家已回報匯款，款項若已入帳請另外退匯給買家')
    if (props.action === OrderAction.站長取消 && isMyship.value && props.order.myshipUrl) list.push('請先到賣貨便確認買家沒有付款，並關閉該賣場；已付款請在賣貨便辦理退款')
    return list
})

const emptyForm = () => ({ myshipUrl: '', trackingNo: '', extraShippingFee: null as number | null, extraFeeNote: '', meetupDate: '', meetupPlace: '', cancelReason: '', adminNote: '' })
const form = ref(emptyForm())
const formError = ref('')
const { isDirty, markClean } = useFormDirty(() => form.value)

watch(isOpen, (open) => {
    if (!open) return
    form.value = {
        ...emptyForm(),
        myshipUrl: props.order.myshipUrl ?? '',
        trackingNo: props.order.trackingNo ?? '',
        meetupDate: props.order.meetupDate ? toDateTimeLocalValue(new Date(props.order.meetupDate)) : '',
        meetupPlace: props.order.meetupPlace ?? '',
        adminNote: props.order.adminNote ?? '',
    }
    formError.value = ''
    markClean()
}, { immediate: true })

const { submitting, submit } = useSubmitting(async () => {
    if (!props.action) return
    const payload: OrderActionRequest = { action: props.action }
    const fields = config.value.fields
    if (fields.includes('myshipUrl')) payload.myshipUrl = form.value.myshipUrl
    if (fields.includes('trackingNo')) payload.trackingNo = form.value.trackingNo
    if (fields.includes('extraShippingFee')) payload.extraShippingFee = Number(form.value.extraShippingFee)
    if (fields.includes('extraFeeNote')) payload.extraFeeNote = form.value.extraFeeNote
    if (fields.includes('cancelReason')) payload.cancelReason = form.value.cancelReason
    if (fields.includes('adminNote')) payload.adminNote = form.value.adminNote
    if (fields.includes('meetupDate')) {
        if (!form.value.meetupDate) { formError.value = '請選擇面交時間'; return }
        payload.meetupDate = new Date(form.value.meetupDate).toISOString()
    }
    if (fields.includes('meetupPlace')) {
        if (!form.value.meetupPlace.trim()) { formError.value = '請填寫面交地點'; return }
        payload.meetupPlace = form.value.meetupPlace
    }
    formError.value = ''
    const updated = await runAdminOrderAction(props.order.orderNo, payload)
    if (!updated) return
    emit('done', updated)
    isOpen.value = false
    sendToast({ title: `已${getOwnerActionLabel(props.order, props.action)}`, color: 'green', icon: 'i-heroicons-information-circle' })
})
</script>
