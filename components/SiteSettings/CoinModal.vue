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
                <MyFormGroup :label="`全站回饋比例（%，0～${COIN_REWARD_PERCENT_MAX}）`">
                    <MyInput v-model="form.coinRewardPercent" type="number" :placeholder="String(COIN_REWARD_PERCENT_DEFAULT)" />
                    <p class="mt-1 text-xs text-steel-600 dark:text-steel-300">商品沒有另外設定回饋枚數時，依實付商品金額回饋；填 0 不回饋。</p>
                </MyFormGroup>
                <MyFormGroup label="每筆最多折抵（%，0～100）">
                    <MyInput v-model="form.coinMaxUsePercent" type="number" :placeholder="String(COIN_MAX_USE_PERCENT_DEFAULT)" />
                    <p class="mt-1 text-xs text-steel-600 dark:text-steel-300">佔優惠後商品金額的比例，不折運費；填 0 不能折抵（兌換數位套件不受限制）。</p>
                </MyFormGroup>
                <p class="rounded-md bg-ochre-50 px-3 py-2 text-sm text-ochre-900 ring-1 ring-ochre-200 dark:bg-ochre-950/60 dark:text-ochre-100 dark:ring-ochre-800 sm:col-span-full">
                    試算：{{ exampleText }}
                </p>
            </FormSection>
        </template>
        <p v-else-if="!loadFailed" class="py-6 text-center text-sm text-steel-600 dark:text-steel-300" role="status">載入中…</p>
    </FormModal>
</template>

<script setup lang="ts">
import { SITE_IMAGE_SPECS } from '~/utils/siteSetting'
import { COIN_DEFAULT_IMAGE, COIN_MAX_USE_PERCENT_DEFAULT, COIN_REWARD_PERCENT_DEFAULT, COIN_REWARD_PERCENT_MAX } from '~/utils/coin'

// 網站設定：模幣圖示、全站回饋比例、每筆最多折抵比例
const isOpen = defineModel<boolean>({ default: false })
const { form, base, loadFailed, errorMessage, isDirty, submitting, submit, setImage, removeImage, imageSrc } = useSiteSettingsForm(isOpen, settings => ({
    coinImageUrl: settings.coinImageUrl,
    coinRewardPercent: settings.coinRewardPercent as number | string,
    coinMaxUsePercent: settings.coinMaxUsePercent as number | string,
}), { successTitle: '已儲存模幣設定' })

// 留空時儲存為預設值（跟 parseSiteSettingsInput 一致）
function readPercentInput(value: number | string, fallback: number): number | null {
    if (value === '') return fallback
    const number = Number(value)
    return Number.isInteger(number) && number >= 0 ? number : null
}

const previewIcon = computed(() => imageSrc('coin') || COIN_DEFAULT_IMAGE)

// 依目前輸入的比例試算，讓站長看得到設定的效果；數值不合法時提示，儲存時會再檢查
const exampleText = computed(() => {
    const reward = readPercentInput(form.value.coinRewardPercent, COIN_REWARD_PERCENT_DEFAULT)
    const maxUse = readPercentInput(form.value.coinMaxUsePercent, COIN_MAX_USE_PERCENT_DEFAULT)
    if (reward === null || maxUse === null) return '比例請填 0 以上的整數'
    const rewardText = reward > 0 ? `售價 1,500 元的商品回饋 ${getListingCoinReward(1500, null, reward).toLocaleString('en-US')} 枚` : '商品預設不回饋（可在商品個別設定）'
    const useText = maxUse > 0 ? `1,000 元的訂單最多折 ${Math.floor(1000 * Math.min(maxUse, 100) / 100).toLocaleString('en-US')} 元` : '結帳不能用模幣折抵'
    return `${rewardText}；${useText}。`
})
</script>
