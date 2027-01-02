<template>
    <FormModal
        v-model="isOpen"
        title="模幣"
        description="模幣是本站專用的點數，1 模幣＝1 元，不會過期；訂單完成後依商品設定回饋，下次結帳可折抵商品金額、也能兌換數位套件。"
        icon="i-heroicons-circle-stack"
        :error="errorMessage"
        :busy="submitting"
        :submit-disabled="loadFailed || !base"
        :dirty="isDirty"
        @submit="submit"
    >
        <template v-if="base">
            <FormSection title="圖示" :columns="1">
                <ImageUploadField :spec="SITE_IMAGE_SPECS.coin" preview-class="h-16 w-16 rounded-lg bg-steel-900" empty-class="text-steel-200" :src="imageSrc('coin')" empty-text="預設圖示" :disabled="submitting" @select="file => setImage('coin', file)" @remove="removeImage('coin')" />
                <!-- 實際顯示大小的預覽：跟金額文字並排 -->
                <p class="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-steel-700 dark:text-steel-200">
                    <span>文字大小預覽：</span>
                    <span class="inline-flex items-center gap-1"><img :src="previewIcon" alt="" class="h-[1.1em] w-[1.1em] object-contain">回饋 15 模幣</span>
                    <span class="inline-flex items-center gap-1 text-lg font-bold"><img :src="previewIcon" alt="" class="h-[1.1em] w-[1.1em] object-contain">1,280</span>
                </p>
            </FormSection>
            <FormSection title="回饋與折抵" :columns="2">
                <div class="flex items-start gap-3 sm:col-span-full">
                    <UToggle v-model="form.coinRewardEnabled" aria-labelledby="coin-reward-enabled-label" class="mt-0.5" />
                    <div>
                        <p id="coin-reward-enabled-label" class="text-sm font-bold text-steel-800 dark:text-steel-100">全站回饋</p>
                        <p class="text-xs text-steel-600 dark:text-steel-300">開啟時沒有另外設定枚數的商品依下方比例回饋，公告列也會輪播回饋公告；關閉時只有另外設定枚數的商品照送。已下單的訂單照下單時算好的回饋入帳。</p>
                    </div>
                </div>
                <MyFormGroup :label="`全站回饋比例（%，0～${COIN_REWARD_PERCENT_MAX}，最多小數 ${COIN_REWARD_PERCENT_DECIMALS} 位）`">
                    <MyInput v-model="form.coinRewardPercent" type="number" step="0.01" inputmode="decimal" :placeholder="String(COIN_REWARD_PERCENT_DEFAULT)" :disabled="!form.coinRewardEnabled" />
                    <p class="mt-1 text-xs text-steel-600 dark:text-steel-300">依實付商品金額計算，合計後無條件捨去（例如 0.1% 時 1,500 元回饋 1 枚）；填 0 不回饋。</p>
                </MyFormGroup>
                <MyFormGroup label="每筆最多折抵（%，0～100）">
                    <MyInput v-model="form.coinMaxUsePercent" type="number" :placeholder="String(COIN_MAX_USE_PERCENT_DEFAULT)" />
                    <p class="mt-1 text-xs text-steel-600 dark:text-steel-300">佔優惠後商品金額的比例，不折運費；填 0 不能折抵（兌換數位套件不受限制）。</p>
                </MyFormGroup>
                <p class="rounded-md bg-ochre-50 px-3 py-2 text-sm text-ochre-900 ring-1 ring-ochre-200 dark:bg-ochre-950/60 dark:text-ochre-100 dark:ring-ochre-800 sm:col-span-full">
                    試算：{{ exampleText }}
                </p>
            </FormSection>
            <FormSection title="回饋公告" :columns="1">
                <MyFormGroup :label="`公告文字（最多 ${ANNOUNCEMENT_TEXT_MAX_LENGTH} 字，留空用預設文字）`">
                    <MyInput v-model="form.coinAnnouncementText" :maxlength="ANNOUNCEMENT_TEXT_MAX_LENGTH" :placeholder="defaultAnnouncementText" />
                    <p class="mt-1 text-xs text-steel-600 dark:text-steel-300">全站回饋開啟時，公告列會跟站長公告輪流顯示這則，按鈕「{{ COIN_ANNOUNCEMENT_BUTTON_TEXT }}」連到商店；預設文字跟著回饋比例改變。訪客可以關掉，文字改了會重新顯示。</p>
                </MyFormGroup>
                <div v-if="previewAnnouncement" class="overflow-hidden rounded-lg ring-1 ring-steel-300 dark:ring-steel-600" aria-label="回饋公告預覽">
                    <SiteAnnouncement preview :items="[previewAnnouncement]" />
                </div>
                <p v-else class="text-xs text-steel-600 dark:text-steel-300">全站回饋關閉或比例為 0 時不顯示回饋公告。</p>
            </FormSection>
        </template>
        <p v-else-if="!loadFailed" class="py-6 text-center text-sm text-steel-600 dark:text-steel-300" role="status">載入中…</p>
    </FormModal>
</template>

<script setup lang="ts">
import { ANNOUNCEMENT_TEXT_MAX_LENGTH, COIN_ANNOUNCEMENT_BUTTON_TEXT, SITE_IMAGE_SPECS, getDefaultCoinAnnouncementText, isCoinAnnouncementActive, toCoinAnnouncementItem } from '~/utils/siteSetting'
import { formatCoins, COIN_DEFAULT_IMAGE, COIN_MAX_USE_PERCENT_DEFAULT, COIN_REWARD_PERCENT_DECIMALS, COIN_REWARD_PERCENT_DEFAULT, COIN_REWARD_PERCENT_MAX } from '~/utils/coin'

// 網站設定：模幣圖示、全站回饋開關與比例、回饋公告文字、每筆最多折抵比例
const isOpen = defineModel<boolean>({ default: false })
const { form, base, loadFailed, errorMessage, isDirty, submitting, submit, setImage, removeImage, imageSrc } = useSiteSettingsForm(isOpen, settings => ({
    coinImageUrl: settings.coinImageUrl,
    coinRewardEnabled: settings.coinRewardEnabled,
    coinRewardPercent: settings.coinRewardPercent as number | string,
    coinAnnouncementText: settings.coinAnnouncementText,
    coinMaxUsePercent: settings.coinMaxUsePercent as number | string,
}), { successTitle: '已儲存模幣設定' })

// 留空時儲存為預設值（跟 parseSiteSettingsInput 一致）；decimals：最多幾位小數
function readPercentInput(value: number | string | null, fallback: number, decimals = 0): number | null {
    if (value === '' || value === null) return fallback
    const number = Number(value)
    if (!Number.isFinite(number) || number < 0) return null
    const scaled = number * 10 ** decimals
    return Math.abs(scaled - Math.round(scaled)) < 1e-6 ? number : null
}

const previewIcon = computed(() => imageSrc('coin') || COIN_DEFAULT_IMAGE)

// 依目前輸入的比例試算，讓站長看得到設定的效果；數值不合法時提示，儲存時會再檢查
const exampleText = computed(() => {
    const reward = readPercentInput(form.value.coinRewardPercent, COIN_REWARD_PERCENT_DEFAULT, COIN_REWARD_PERCENT_DECIMALS)
    const maxUse = readPercentInput(form.value.coinMaxUsePercent, COIN_MAX_USE_PERCENT_DEFAULT)
    if (reward === null) return `回饋比例請填 0 以上、最多小數 ${COIN_REWARD_PERCENT_DECIMALS} 位的數字`
    if (maxUse === null) return '折抵比例請填 0 以上的整數'
    const rewardText = !form.value.coinRewardEnabled ? '全站回饋關閉，只有另外設定枚數的商品回饋' : reward > 0 ? `售價 1,500 元的商品回饋 ${formatCoins(getListingCoinReward(1500, null, reward))}` : '商品預設不回饋（可在商品個別設定）'
    const useText = maxUse > 0 ? `1,000 元的訂單最多折 ${Math.floor(1000 * Math.min(maxUse, 100) / 100).toLocaleString('en-US')} 元` : '結帳不能用模幣折抵'
    return `${rewardText}；${useText}。`
})

// 回饋公告：留空時的預設文字跟著目前輸入的比例；預覽用還沒儲存的表單內容
const formRewardPercent = computed(() => readPercentInput(form.value.coinRewardPercent, COIN_REWARD_PERCENT_DEFAULT, COIN_REWARD_PERCENT_DECIMALS) ?? 0)
const defaultAnnouncementText = computed(() => getDefaultCoinAnnouncementText(formRewardPercent.value))
const previewAnnouncement = computed(() => {
    const settings = { coinRewardEnabled: form.value.coinRewardEnabled, coinRewardPercent: formRewardPercent.value, coinAnnouncementText: form.value.coinAnnouncementText }
    return isCoinAnnouncementActive(settings) ? toCoinAnnouncementItem(settings) : null
})
</script>
