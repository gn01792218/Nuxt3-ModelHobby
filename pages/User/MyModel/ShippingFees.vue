<template>
    <main>
        <SectionTitle title="運費設定" icon="i-heroicons-truck" />
        <ul class="mb-4 list-disc space-y-1 pl-5 text-sm text-steel-300">
            <li>交貨便／店到店依商品總額（優惠折抵前）分級距，7-11 賣貨便每筆固定運費，都是整筆訂單收一次；面交固定免運。</li>
            <li>超商或賣貨便調整運費時在這裡修改，儲存後商品頁、條款、購物車與結帳立即套用，不需重新部署。</li>
            <li>已成立的訂單運費不變；修改前已進入結帳頁的買家送出時會被要求重新確認金額。</li>
        </ul>
        <div v-if="table === null" class="py-16 text-center text-steel-300">
            <p class="mb-4">{{ pending ? '載入中…' : '運費載入失敗，請稍後再試。' }}</p>
            <UButton v-if="!pending" color="primary" label="重新載入" @click="refresh()" />
        </div>
        <PanelCard v-else class="max-w-2xl space-y-4">
            <ShopShippingFeeTable :table="table" />
            <UButton icon="i-heroicons-pencil-square" color="primary" label="修改運費" @click="editOpen = true" />
        </PanelCard>
        <ShopShippingFeeEditModal v-if="table" v-model="editOpen" :source="table" @saved="onSaved" />
    </main>
</template>

<script setup lang="ts">
import useShopAPI from '~/composables/api/useShopAPI'
import type { ShippingFeeTable } from '~/data/shop'

// 站長後台：超商運費級距表（公開 API 讀取、owner API 寫入）
const { useShippingFeeTable } = useShopAPI()
const { data, pending, refresh } = useShippingFeeTable()
const table = computed(() => data.value ?? null)
const editOpen = ref(false)

//儲存成功後直接更新共用的資料，前台元件（同一個 key）也會跟著顯示新費率
function onSaved(saved: ShippingFeeTable) {
    data.value = saved
}

usePageSeo(() => ({ title: '運費設定' }))
</script>
