<template>
    <FormModal
        :model-value="!!kit"
        title="販售設定"
        :subtitle="kit?.title"
        icon="i-heroicons-shopping-bag"
        size="sm"
        description="上架或設定模幣兌換價後會出現在商店的「數位套件」分頁。現金購買只接受匯款，確認入帳時自動派發；模幣兌換當下扣模幣並派發。售出與兌換的份數都跟送禮一起算進限量，下架不影響已成立的訂單。"
        :error="formError"
        :dirty="isDirty"
        :busy="submitting"
        @update:model-value="value => { if (!value) emit('close') }"
        @submit="submit"
    >
        <FormSection title="售價與上架" :columns="1">
            <UInput v-model="form.price" type="number" inputmode="numeric" :min="1" :max="KIT_PRICE_MAX" placeholder="例如 199" aria-label="售價" autofocus>
                <template #leading><span class="text-xs text-steel-500 dark:text-steel-300">NT$</span></template>
            </UInput>
            <UToggle v-model="form.onSale" aria-label="上架販售" />
            <p class="text-xs text-steel-600 dark:text-steel-300">{{ form.onSale ? '上架中：商店看得到，可以下單' : '未上架：商店看不到，已成立的訂單照常處理' }}</p>
        </FormSection>
        <FormSection title="模幣兌換" :columns="1">
            <UInput v-model="form.coinPrice" type="number" inputmode="numeric" :min="1" :max="COIN_AMOUNT_MAX" placeholder="例如 300，留空代表不能用模幣兌換" aria-label="模幣兌換價">
                <template #leading><CoinIcon /></template>
            </UInput>
            <p class="text-xs text-steel-600 dark:text-steel-300">會員用這個數量的{{ COIN_NAME }}全額兌換一盒（1 {{ COIN_NAME }} ＝ 1 元），兌換後不退回；跟現金上架各自獨立，只設兌換價不上架時商店只能用{{ COIN_NAME }}兌換。</p>
        </FormSection>
        <FormSection title="商品說明" :columns="1">
            <UTextarea v-model="form.saleNote" :rows="5" :maxlength="KIT_SALE_NOTE_MAX_LENGTH" placeholder="選填，顯示在商品頁（純文字，可換行）" aria-label="商品說明" />
            <p class="text-right text-xs text-steel-600 dark:text-steel-300">{{ form.saleNote.length }} / {{ KIT_SALE_NOTE_MAX_LENGTH }}</p>
        </FormSection>
    </FormModal>
</template>

<script setup lang="ts">
import useDigitalKitAPI from '~/composables/api/useDigitalKitAPI'
import type { AdminDigitalKit } from '~/types/digitalKit'
import { KIT_PRICE_MAX, KIT_SALE_NOTE_MAX_LENGTH, parseKitSaleSetting } from '~/utils/kitShop'
import { COIN_AMOUNT_MAX, COIN_NAME } from '~/utils/coin'

// 站長：設定一盒套件的販售（售價、上架、模幣兌換價、商品說明）；kit 有值時開啟，存檔成功回傳最新的套件清單
const props = defineProps<{ kit: AdminDigitalKit | null }>()
const emit = defineEmits<{ close: [], saved: [kits: AdminDigitalKit[]] }>()

const { setKitSale } = useDigitalKitAPI()
const form = ref<{ price: string | number, onSale: boolean, coinPrice: string | number, saleNote: string }>({ price: '', onSale: false, coinPrice: '', saleNote: '' })
const formError = ref('')
const { isDirty, markClean } = useFormDirty(() => form.value)

watch(() => props.kit, (kit) => {
    if (!kit) return
    form.value = { price: kit.price ?? '', onSale: kit.onSale, coinPrice: kit.coinPrice ?? '', saleNote: kit.saleNote }
    formError.value = ''
    markClean()
}, { immediate: true })

const { submitting, submit } = useSubmitting(async () => {
    if (!props.kit) return
    const parsed = parseKitSaleSetting(form.value)
    if (parsed.error !== undefined) {
        formError.value = parsed.error
        return
    }
    formError.value = ''
    const result = await setKitSale(props.kit.slug, parsed.data)
    if (!result) return
    markClean()
    emit('saved', result)
    emit('close')
})
</script>
