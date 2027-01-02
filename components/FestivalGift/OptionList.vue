<template>
    <!-- 節慶禮的禮物選項（領取頁、站長預覽共用）：只能選一個且可以選時是單選卡片 -->
    <div>
        <p v-if="!options.length" class="text-steel-300">這個活動目前沒有可以領的禮物。</p>
        <div v-else class="grid grid-cols-1 gap-3 md:grid-cols-2" :role="selectable ? 'radiogroup' : undefined" :aria-labelledby="selectable ? labelledby : undefined">
            <component
                :is="selectable ? 'label' : 'div'"
                v-for="option in options"
                :key="option.key"
                class="relative block rounded-2xl transition motion-reduce:transition-none"
                :class="[
                    selectable && !blockerOf(option) ? 'cursor-pointer' : '',
                    selected === option.key ? 'ring-4 ring-ochre-300' : 'ring-1 ring-white/10',
                ]"
            >
                <input
                    v-if="selectable"
                    v-model="selected"
                    type="radio"
                    :name="`festival-gift-option-${labelledby}`"
                    :value="option.key"
                    :disabled="!!blockerOf(option)"
                    class="peer sr-only"
                >
                <span v-if="selectable && selected === option.key" class="absolute -right-2 -top-2 z-10 grid h-8 w-8 place-items-center rounded-full bg-ochre-400 text-earth-950 ring-2 ring-earth-950" aria-hidden="true">
                    <UIcon name="i-heroicons-check-20-solid" class="h-5 w-5" />
                </span>
                <!-- 登入者領到的套件：整張卡片連到那一份禮物，直接進數位組裝 -->
                <NuxtLink
                    v-if="option.type === 'kit' && kitLinks[option.kit.slug]"
                    :to="kitLinks[option.kit.slug]"
                    class="flex h-full gap-4 rounded-2xl bg-olive-900 p-4 ring-2 ring-ochre-300 transition hover:bg-olive-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-acent-300 motion-reduce:transition-none"
                    :aria-label="`去拼裝「${option.kit.title}」`"
                >
                    <DigitalKitBoxArt :slug="option.kit.slug" :title="option.kit.title" decorative class="w-28 shrink-0 self-start rounded-lg sm:w-36" />
                    <div class="min-w-0 space-y-1">
                        <p class="text-xs font-bold text-ochre-300">你領到的數位組裝模型</p>
                        <h3 class="font-bold text-steel-50">{{ option.kit.title }}</h3>
                        <DigitalKitDifficulty :value="option.kit.difficulty" />
                        <p class="text-sm text-steel-300">{{ option.kit.summary }}</p>
                        <span class="inline-flex items-center gap-1 rounded-full bg-ochre-400 px-3 py-1 text-sm font-bold text-earth-950">
                            <UIcon name="i-heroicons-wrench-screwdriver" class="h-4 w-4" aria-hidden="true" />去拼裝<UIcon name="i-heroicons-chevron-right-20-solid" class="h-4 w-4" aria-hidden="true" />
                        </span>
                    </div>
                </NuxtLink>
                <div v-else-if="option.type === 'kit'" class="flex h-full gap-4 rounded-2xl bg-olive-900 p-4 peer-focus-visible:ring-2 peer-focus-visible:ring-acent-300" :class="blockerOf(option) ? 'opacity-60' : ''">
                    <DigitalKitBoxArt :slug="option.kit.slug" :title="option.kit.title" decorative class="w-28 shrink-0 self-start rounded-lg sm:w-36" />
                    <div class="min-w-0 space-y-1">
                        <p class="text-xs font-bold text-ochre-300">數位組裝模型</p>
                        <h3 class="font-bold text-steel-50">{{ option.kit.title }}</h3>
                        <DigitalKitDifficulty :value="option.kit.difficulty" />
                        <p class="text-sm text-steel-300">{{ option.kit.summary }}</p>
                        <p class="text-xs text-steel-300">{{ option.kit.partCount }} 個零件<template v-if="option.limited">・數量有限、送完為止</template></p>
                        <p v-if="blockerOf(option)" class="text-sm font-bold text-ochre-300">{{ blockerOf(option) }}</p>
                    </div>
                </div>
                <div v-else class="h-full rounded-2xl peer-focus-visible:ring-2 peer-focus-visible:ring-acent-300">
                    <CouponSummaryCard :summary="option.coupon" :muted="!!blockerOf(option)" :glow="false">
                        <span v-if="blockerOf(option)" class="text-sm font-bold text-ochre-300">{{ blockerOf(option) }}</span>
                        <span v-else class="text-xs text-earth-200">領取後放進「優惠券與購物金」，結帳時符合條件自動列出</span>
                    </CouponSummaryCard>
                </div>
            </component>
        </div>
    </div>
</template>

<script setup lang="ts">
import type { FestivalGiftOption } from '~/types/festivalGift'
import { getFestivalGiftOptionBlocker } from '~/utils/festivalGift'

// ownedCouponIds：登入者已經有的券（標示「你已經有這張券了」、不能選）；labelledby：單選群組的標題 id
// kitLinks：登入者領到的套件（套件 slug → 禮物頁路徑，getClaimedKitGiftPaths），卡片變成連結直接去拼裝
const props = withDefaults(defineProps<{
    options: FestivalGiftOption[]
    selectable?: boolean
    ownedCouponIds?: number[]
    labelledby?: string
    kitLinks?: Record<string, string>
}>(), { selectable: false, ownedCouponIds: () => [], labelledby: 'gift-options-title', kitLinks: () => ({}) })
const selected = defineModel<string | null>('selected', { default: null })
const blockerOf = (option: FestivalGiftOption) => getFestivalGiftOptionBlocker(option, props.ownedCouponIds)
</script>
