<template>
    <!-- 洞洞樂一個獎項的欄位：等級、種類、數量、券或套件、名稱、大獎；實體獎品另有兌換期限與說明（locked 時只有這兩欄能改）
         編輯盤面的每個獎項、最後一洞獎、開盤後加碼共用 -->
    <div class="space-y-2 rounded-lg p-2.5 ring-1 ring-steel-200 dark:ring-steel-700">
        <div class="flex flex-wrap items-end gap-2">
            <MyFormGroup label="獎項名稱" class="w-28">
                <MyInput v-model="prize.tier" :maxlength="POKE_TIER_MAX_LENGTH" :placeholder="tierPlaceholder" :disabled="locked" />
            </MyFormGroup>
            <MyFormGroup label="種類" class="w-32">
                <USelect v-model="prize.type" :options="TYPE_OPTIONS" :disabled="locked" :aria-label="`${label}的種類`" @change="onTypeChange" />
            </MyFormGroup>
            <MyFormGroup v-if="showQuantity" label="數量" class="w-20">
                <MyInput v-model="prize.quantity" type="number" inputmode="numeric" min="1" :disabled="locked" />
            </MyFormGroup>
            <UCheckbox v-if="showGrand" v-model="prize.isGrand" label="大獎" :disabled="locked" class="pb-2" />
            <div v-if="$slots.actions" class="ml-auto flex gap-1"><slot name="actions" /></div>
        </div>
        <div class="grid gap-2 sm:grid-cols-2">
            <MyFormGroup v-if="prize.type === 'coupon'" label="會員專屬優惠券">
                <USelect :model-value="prize.couponId ?? undefined" :options="couponOptions" placeholder="請選擇" :disabled="locked" :aria-label="`${label}的優惠券`" @update:model-value="value => { prize.couponId = toPokeFormNumber(value); fillName() }" />
            </MyFormGroup>
            <MyFormGroup v-if="prize.type === 'kit'" label="數位套件">
                <USelect :model-value="prize.kitSlug ?? undefined" :options="kitOptions" placeholder="請選擇" :disabled="locked" :aria-label="`${label}的套件`" @update:model-value="value => { prize.kitSlug = value ? String(value) : null; fillName() }" />
            </MyFormGroup>
            <MyFormGroup :label="`獎品名稱（會員看到，最多 ${POKE_PRIZE_NAME_MAX_LENGTH} 字）`" :class="{ 'sm:col-span-full': prize.type === 'physical' }">
                <MyInput v-model="prize.name" :maxlength="POKE_PRIZE_NAME_MAX_LENGTH" :placeholder="prize.type === 'physical' ? '例如：MG 獨角獸鋼彈' : '選好後自動帶入，可修改'" :disabled="locked" />
            </MyFormGroup>
        </div>
        <!-- 實體獎品：隨買家下一筆訂單寄出，期限與說明開盤後也能改 -->
        <div v-if="prize.type === 'physical'" class="grid gap-2 sm:grid-cols-[12rem_1fr]">
            <MyFormGroup label="兌換期限（選填，含當天）">
                <DateField v-model="prize.redeemDate" :label="`${label}的兌換期限`" />
            </MyFormGroup>
            <MyFormGroup :label="`兌換說明（選填，會員看到，最多 ${POKE_REDEEM_NOTE_MAX_LENGTH} 字）`">
                <MyInput v-model="prize.redeemNote" :maxlength="POKE_REDEEM_NOTE_MAX_LENGTH" placeholder="例如：顏色隨機出貨" />
            </MyFormGroup>
        </div>
        <p v-if="issue" class="text-xs font-bold text-acent-700 dark:text-acent-300">{{ issue }}</p>
    </div>
</template>

<script setup lang="ts">
import type { PokeChoices, PokePrizeType } from '~/types/pokeGame'
import { POKE_PRIZE_NAME_MAX_LENGTH, POKE_PRIZE_TYPE_LABELS, POKE_REDEEM_NOTE_MAX_LENGTH, POKE_TIER_MAX_LENGTH } from '~/utils/pokeGame'
import { toPokeFormNumber, type PokePrizeForm } from '~/utils/pokePrizeForm'

const prize = defineModel<PokePrizeForm>({ required: true })
const props = withDefaults(defineProps<{
    label: string //報讀用，例如「第 1 個獎項」
    choices: PokeChoices | null //可選的套件與會員專屬券
    locked?: boolean //開盤後：只能改兌換期限與說明
    showQuantity?: boolean
    showGrand?: boolean
    tierPlaceholder?: string
    issue?: string | null //現在自動發會失敗的原因
}>(), { locked: false, showQuantity: true, showGrand: true, tierPlaceholder: '頭獎', issue: null })

const TYPE_OPTIONS = (Object.keys(POKE_PRIZE_TYPE_LABELS) as PokePrizeType[]).map(value => ({ value, label: POKE_PRIZE_TYPE_LABELS[value] }))
const couponOptions = computed(() => (props.choices?.coupons ?? []).map(coupon => ({
    value: coupon.id,
    label: `${coupon.name}（${coupon.title}）${coupon.issue ? `・${coupon.issue}` : ''}`,
    disabled: !!coupon.issue,
})))
const kitOptions = computed(() => (props.choices?.kits ?? []).map(kit => ({
    value: kit.slug,
    label: `${kit.title}${kit.remaining === null ? '' : kit.remaining ? `（剩 ${kit.remaining} 盒）` : '（已送完）'}`,
    disabled: kit.remaining === 0,
})))

function onTypeChange() {
    prize.value.couponId = null
    prize.value.kitSlug = null
    prize.value.name = ''
}
// 選了券或套件時，獎品名稱自動帶入會員看到的名稱（沒填過才帶）
function fillName() {
    const { couponId, kitSlug, type } = prize.value
    const title = type === 'coupon'
        ? props.choices?.coupons.find(coupon => coupon.id === couponId)?.title
        : props.choices?.kits.find(kit => kit.slug === kitSlug)?.title
    if (title && !prize.value.name.trim()) prize.value.name = title.slice(0, POKE_PRIZE_NAME_MAX_LENGTH)
}
</script>
