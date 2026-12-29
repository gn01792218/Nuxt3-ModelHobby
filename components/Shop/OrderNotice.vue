<template>
    <ul class="list-disc space-y-1.5 pl-5 text-sm leading-relaxed">
        <li v-if="hasTransfer"><b>付款方式</b>：銀行轉帳{{ hasMeetup ? "（面交也需先匯款）" : "" }}，請於下單後 {{ SHOP_RULES.paymentDeadlineHours }} 小時內完成匯款並到訂單頁回報帳號末五碼，逾期未回報訂單自動取消。</li>
        <li v-if="hasMyship"><b>7-11 賣貨便</b>：取貨方式選賣貨便時改在賣貨便付款，賣家開立賣場後會寄連結給您，請於 {{ SHOP_RULES.paymentDeadlineHours }} 小時內在賣貨便下單並以線上付款完成付款（不接受取貨付款），逾期未付款賣家可能取消訂單；提供賣場連結後如需取消請聯絡賣家。</li>
        <li><b>轉帳手續費</b>：由買家負擔。</li>
        <li><b>出貨時機</b>：賣家確認實際入帳（賣貨便為確認付款）後才出貨，匯款截圖不視為付款完成。</li>
        <li><b>照標價販售</b>：不議價。</li>
        <li><b>加購優惠</b>：{{ ADD_ON_ORDER_NOTICE }}</li>
        <template v-if="hasDelivery">
            <li><b>運費與分箱</b>：運費依商品總額計算，一筆訂單以一箱計；多件商品裝不進一箱時需分箱寄送，賣家會主動聯繫並追加運費，補足後才出貨；不同意追加可取消訂單、已付款全額退款，不支援只取消其中幾件。</li>
            <li><b>超商理賠</b>：超商運送理賠上限約 {{ SHOP_RULES.cvsCompensationLimit.toLocaleString('en-US') }} 元，高單價商品建議面交。</li>
            <li><b>超商取貨期限</b>：包裹到店後請於期限內取貨（約 {{ SHOP_RULES.cvsPickupDays }} 天，以超商通知為準），未取貨退回的來回運費由買家負擔，退回後才辦理退款。</li>
        </template>
        <li v-if="hasDelivery"><b>門市資訊</b>：{{ storeInfoText }}填錯導致的退件由買家負擔。</li>
        <li v-if="hasMeetup"><b>面交</b>：限{{ SHOP_RULES.meetupCity }}，賣家確認入帳後聯繫約定時間地點，面交不收現金。</li>
        <li><b>商品狀況</b>：二手/庫存品以商品頁照片與盒況說明為準，下單前請確認。</li>
        <li><b>不退換貨</b>：商品售出後不接受退貨、換貨，請於下單前確認照片、盒況說明，有疑問先詢問賣家。</li>
        <li v-if="hasDelivery"><b>運送損壞</b>：模型易碎，賣家會妥善包裝；運送途中破損或遺失依超商理賠規定處理，請保留外箱與開箱錄影/照片並於取貨當天聯繫，賣家協助提供寄件資料申請理賠，不另行退換。</li>
        <li><b>可能缺貨</b>：部分商品同時於其他平台販售，若已售出，賣家會聯繫取消並全額退款。</li>
    </ul>
</template>

<script setup lang="ts">
import { ALL_SHIPPING_METHODS, SHOP_RULES, ShippingMethod } from "~/data/shop"
import { ADD_ON_ORDER_NOTICE } from "~/utils/addOn"
// 下單須知：結帳頁、條款頁、商品明細頁共用同一份內容
// methods：只列這些取貨方式相關的條目（例如商品頁傳這件商品能選的方式、結帳頁傳目前選的方式），隱藏其他方式專用的條目；不傳時列出全部（條款頁）
const props = defineProps<{ methods?: ShippingMethod[] }>()
const shownMethods = computed(() => props.methods ?? ALL_SHIPPING_METHODS)
const hasMeetup = computed(() => shownMethods.value.includes(ShippingMethod.面交))
const hasMyship = computed(() => shownMethods.value.includes(ShippingMethod.賣貨便))
const hasCvs = computed(() => shownMethods.value.some(method => isCvsShipping(method)))
//寄到超商取貨（交貨便、店到店、賣貨便）
const hasDelivery = computed(() => shownMethods.value.some(method => isStorePickupShipping(method)))
//匯款付款（賣貨便以外）
const hasTransfer = computed(() => shownMethods.value.some(method => !isMyshipShipping(method)))
const storeInfoText = computed(() => [
    hasCvs.value ? '交貨便／店到店的取件門市店號/店名由買家填寫' : '',
    hasMyship.value ? '賣貨便的門市在賣貨便下單時選擇' : '',
].filter(Boolean).join('，') + '，')
</script>
