<template>
    <!-- 用模幣兌換數位套件：餘額不足時按鈕直接說明差多少並停用；按下先確認（目前餘額、兌換後餘額、不退回），成功後引導到我的禮物 -->
    <div class="space-y-1">
        <UButton
            block
            size="lg"
            color="ochre"
            variant="solid"
            :disabled="disabled || !balanceReady || shortfall > 0"
            :aria-describedby="hintId"
            @click="confirmOpen = true"
        >
            <CoinIcon />{{ buttonLabel }}
        </UButton>
        <p :id="hintId" class="text-xs text-steel-300">
            <template v-if="!balanceReady">讀取模幣餘額中…</template>
            <template v-else>目前餘額 <CoinAmount :amount="coins" />；兌換當下扣除並立即派發，兌換後不會退回{{ COIN_NAME }}。</template>
        </p>
        <ConfirmModal
            v-model="confirmOpen"
            :title="`用 ${formatCoins(kit.coinPrice)}兌換「${kit.title}」？`"
            :confirm-label="`確定兌換`"
            :loading="submitting"
            @confirm="redeem"
        >
            <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm text-steel-700 dark:text-steel-200">
                <dt>目前餘額</dt>
                <dd class="text-right"><CoinAmount :amount="coins" /></dd>
                <dt>兌換扣除</dt>
                <dd class="text-right"><CoinAmount :amount="kit.coinPrice" prefix="−" /></dd>
                <dt class="font-bold">兌換後餘額</dt>
                <dd class="text-right font-bold"><CoinAmount :amount="coins - kit.coinPrice" /></dd>
            </dl>
            <p class="text-sm font-bold text-acent-700 dark:text-acent-300">兌換後套件立即派發到你的帳號，不會退回{{ COIN_NAME }}。</p>
        </ConfirmModal>
    </div>
</template>

<script setup lang="ts">
import useKitShopAPI from '~/composables/api/useKitShopAPI'
import useCouponAPI from '~/composables/api/useCouponAPI'
import type { ShopKit } from '~/types/digitalKit'
import { COIN_NAME, formatCoins } from '~/utils/coin'
import { getKitCoinShortfall } from '~/utils/kitShop'

// 呼叫端已確認登入且 Email 已驗證；disabled 由呼叫端依休假等狀態傳入
const props = defineProps<{ kit: ShopKit & { coinPrice: number }, disabled?: boolean }>()

const hintId = useId()
const { coins } = useCouponNotice()
const { getMyCoins } = useCouponAPI()
const { redeemKitWithCoins } = useKitShopAPI()
const { sendToast } = useMyToast()
const balanceReady = ref(false)
const confirmOpen = ref(false)
const submitting = ref(false)

//頭像選單的餘額可能還沒讀到，進頁面時以最新餘額為準
onMounted(async () => {
    const summary = await getMyCoins()
    if (summary) coins.value = summary.balance
    balanceReady.value = true
})

const shortfall = computed(() => getKitCoinShortfall(coins.value, props.kit.coinPrice))
const buttonLabel = computed(() => shortfall.value > 0
    ? `${COIN_NAME}不足，還差 ${formatCoins(shortfall.value)}`
    : `用 ${formatCoins(props.kit.coinPrice)}兌換`)

async function redeem() {
    if (submitting.value) return
    submitting.value = true
    try {
        const result = await redeemKitWithCoins(props.kit.slug, props.kit.coinPrice)
        if (!result) {
            //失敗（例如兌換價變動、餘額不足）：重新讀餘額，讓按鈕與提示反映最新狀態
            const summary = await getMyCoins()
            if (summary) coins.value = summary.balance
            confirmOpen.value = false
            return
        }
        coins.value = result.balance
        confirmOpen.value = false
        sendToast({ title: `已兌換「${result.title}」`, description: '套件已派發到「我的禮物」，可以開始組裝了', color: 'green', icon: 'i-heroicons-gift' })
        await navigateTo('/User/Gifts')
    }
    finally {
        submitting.value = false
    }
}
</script>
