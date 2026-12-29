<template>
    <div class="space-y-8">
        <section class="space-y-2 text-sm leading-relaxed">
            <p>本站「模型出清」為站長個人出清自用模型庫存，只有站長一位賣家，商品照標價販售。下單即表示您已閱讀並同意以下條款與下單須知。</p>
            <ul class="list-disc space-y-1.5 pl-5">
                <li>付款方式：銀行轉帳（賣家人工確認入帳後才出貨或面交），面交也需先匯款，不收現金；取貨方式選 7-11 賣貨便時改在賣貨便以線上付款付清（賣家確認付款後才出貨）。</li>
                <li>取貨方式：面交（限{{ SHOP_RULES.meetupCity }}）、7-11 交貨便、全家店到店，或 7-11 賣貨便（皆不提供取貨付款）。</li>
                <li>結帳需登入會員；訂單狀態以本站訂單頁為準。</li>
                <li>賣家保留因缺貨、資料不實或其他異常情形取消訂單的權利，已付款者全額退款。</li>
                <li>
                    個人資料的蒐集與使用方式請見
                    <NuxtLink to="/privacy" class="underline" :target="newTabLinks ? '_blank' : undefined">隱私權政策</NuxtLink>。
                </li>
            </ul>
        </section>
        <section>
            <h2 class="mb-3 text-lg font-bold">下單須知</h2>
            <ShopOrderNotice />
        </section>
        <section>
            <h2 class="mb-3 text-lg font-bold">運費</h2>
            <ShopShippingFeeTable show-all />
        </section>
        <section id="add-on">
            <h2 class="mb-3 text-lg font-bold">加購優惠</h2>
            <ShopAddOnRules />
        </section>
        <section>
            <h2 class="mb-3 text-lg font-bold">交易安全與防詐</h2>
            <ShopAntiFraudNotice />
        </section>
        <section class="space-y-2 text-sm leading-relaxed">
            <h2 class="text-lg font-bold">退款</h2>
            <p>商品不接受退換貨，但下列情形會取消訂單並退款：出貨前因缺貨、分箱追加運費未獲同意或賣家取消的訂單（全額退款）；超商未取貨退回的訂單（扣除來回運費後退款）。</p>
        </section>
    </div>
</template>

<script setup lang="ts">
import { SHOP_RULES } from "~/data/shop"

// 服務條款內容：條款頁與結帳頁的條款彈窗共用；文字顏色沿用外層，頁面（固定深色底）與彈窗（跟著淺色/深色模式）各自設定
// newTabLinks：結帳頁的彈窗裡連結另開新分頁，避免換頁後填到一半的結帳資料不見
defineProps<{ newTabLinks?: boolean }>()
</script>
