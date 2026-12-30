<template>
    <main class="mx-auto max-w-3xl space-y-6 text-sm leading-relaxed text-steel-200">
        <SectionTitle title="隱私權政策" icon="i-heroicons-shield-check" />
        <section class="space-y-2">
            <h2 class="text-lg font-bold text-steel-100">蒐集的資料</h2>
            <ul class="list-disc space-y-1.5 pl-5">
                <li>會員資料：註冊或 Google 登入時提供的 Email 與顯示名稱、註冊與最後登入時間，以及您在「會員資料」自行填寫的暱稱與簡介（簡介只有您與賣家看得到）。</li>
                <li>訂單資料：收件人姓名、電話、Email、超商門市、面交區域/時段、匯款帳號末五碼與匯款時間。</li>
            </ul>
        </section>
        <section class="space-y-2">
            <h2 class="text-lg font-bold text-steel-100">使用目的與範圍</h2>
            <p>上述資料只用於會員登入、處理訂單、寄送商品、對帳與通知訂單狀態，不會出售或提供給無關的第三人；寄送超商包裹時，收件人姓名、電話與門市會提供給超商物流業者。</p>
        </section>
        <section class="space-y-2">
            <h2 class="text-lg font-bold text-steel-100">保存與刪除</h2>
            <p>訂單資料於交易完成後保存一段合理期間以處理售後問題；您可以聯繫賣家查詢、更正或要求刪除您的個人資料，法令另有規定者除外。</p>
        </section>
        <section class="space-y-2">
            <h2 class="text-lg font-bold text-steel-100">Cookie 與瀏覽器儲存</h2>
            <p>本站使用 Cookie 與瀏覽器儲存空間維持登入狀態與購物車內容。</p>
            <p>為了統計每日瀏覽人數、商品與作品的瀏覽次數及商品加入購物車的次數，本站會在瀏覽器儲存一組隨機產生的匿名代碼，只用來判斷同一個瀏覽器當天是否來過；另外會記錄您是從哪一類網站或連結進入本站（例如 Google、蝦皮，只記網站名稱，不記完整網址）。不記錄 IP 位址，也不使用第三方分析服務，統計結果只有站長看得到。清除瀏覽器資料即可刪除這組代碼。</p>
        </section>
    </main>
</template>

<script setup lang="ts">
usePageSeo(() => ({ title: '隱私權政策' }))
</script>
