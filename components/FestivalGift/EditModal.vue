<template>
    <FormModal
        v-model="isOpen"
        :title="source ? '編輯節慶禮' : '新增節慶禮'"
        :subtitle="source ? source.name : undefined"
        :icon="source ? undefined : 'i-heroicons-plus'"
        size="lg"
        :submit-label="source ? '儲存修改' : '新增'"
        :error="formError"
        :dirty="isDirty"
        :busy="submitting"
        @submit="submit"
    >
        <div class="space-y-4">
            <FormSection title="基本資料">
                <MyFormGroup :label="`名稱（只有你看得到，最多 ${FESTIVAL_GIFT_NAME_MAX_LENGTH} 字）`">
                    <MyInput v-model="form.name" :maxlength="FESTIVAL_GIFT_NAME_MAX_LENGTH" placeholder="例如：2027 新年禮" />
                </MyFormGroup>
                <MyFormGroup :label="`會員看到的活動名稱（最多 ${FESTIVAL_GIFT_TITLE_MAX_LENGTH} 字）`">
                    <MyInput v-model="form.title" :maxlength="FESTIVAL_GIFT_TITLE_MAX_LENGTH" placeholder="例如：2027 新年禮" />
                </MyFormGroup>
                <MyFormGroup :label="`領取頁網址代碼（小寫英文、數字、連字號，最多 ${FESTIVAL_GIFT_SLUG_MAX_LENGTH} 字）`" class="sm:col-span-full">
                    <MyInput v-model="form.slug" :maxlength="FESTIVAL_GIFT_SLUG_MAX_LENGTH" placeholder="例如：new-year-2027" />
                    <p class="mt-1 text-xs text-steel-600 dark:text-steel-300">網址：/gift/{{ form.slug || '代碼' }}<template v-if="source">（改了之後舊網址會失效）</template></p>
                </MyFormGroup>
                <MyFormGroup :label="`活動說明（選填，顯示在領取頁與橫幅，最多 ${FESTIVAL_GIFT_DESCRIPTION_MAX_LENGTH} 字）`" class="sm:col-span-full">
                    <UTextarea v-model="form.description" :rows="2" autoresize :maxlength="FESTIVAL_GIFT_DESCRIPTION_MAX_LENGTH" placeholder="例如：謝謝大家這一年的支持，新年快樂！" />
                </MyFormGroup>
                <MyFormGroup :label="`祝福（選填，寫進數位套件禮物，最多 ${KIT_GIFT_MESSAGE_MAX_LENGTH} 字）`" class="sm:col-span-full">
                    <UTextarea v-model="form.message" :rows="2" autoresize :maxlength="KIT_GIFT_MESSAGE_MAX_LENGTH" placeholder="例如：祝你新的一年吉羊如意！" />
                </MyFormGroup>
                <UCheckbox v-model="form.isActive" label="啟用（停用後領取頁與橫幅都不顯示）" class="sm:col-span-full" />
            </FormSection>

            <FormSection title="領取期間" hint="Email 已驗證的會員在期間內到領取頁領取，每人每個活動限領一次">
                <DateField v-model="form.startDate" label="開始日" />
                <DateField v-model="form.endDate" label="結束日（用到當天結束）" />
            </FormSection>

            <FormSection title="領取方式" :columns="1">
                <div class="flex flex-wrap gap-2" role="radiogroup" aria-label="領取方式">
                    <ToggleChip v-for="mode in FESTIVAL_GIFT_MODES" :key="mode" tone="adaptive" role="radio" :active="form.mode === mode" :aria-checked="form.mode === mode" @click="form.mode = mode">
                        {{ FESTIVAL_GIFT_MODE_LABELS[mode] }}
                    </ToggleChip>
                </div>
                <p class="text-xs text-steel-600 dark:text-steel-300">{{ form.mode === 'one' ? '會員從下面勾選的禮物裡挑一個，選了就不能換。' : '會員按一次就拿到下面勾選的所有禮物（送完或已經有的券會略過）。' }}</p>
            </FormSection>

            <FormSection :title="`禮物選項（合計最多 ${FESTIVAL_GIFT_OPTIONS_MAX} 個）`" hint="數位套件的限量在「數位套件」頁設定，與手動送、買就送合計" :columns="1">
                <p v-if="!choices" class="text-sm text-steel-600 dark:text-steel-300" role="status">{{ choicesFailed ? '讀取套件與優惠券失敗，請關閉後再試一次' : '讀取中…' }}</p>
                <template v-else>
                    <fieldset class="space-y-2">
                        <legend class="mb-1 text-sm font-bold">數位套件</legend>
                        <label v-for="kit in choices.kits" :key="kit.slug" class="flex cursor-pointer items-center gap-3 rounded-lg p-2 ring-1 ring-steel-200 dark:ring-steel-700">
                            <input type="checkbox" class="h-4 w-4" :checked="form.kitSlugs.includes(kit.slug)" @change="toggle(form.kitSlugs, kit.slug)">
                            <DigitalKitBoxArt :slug="kit.slug" :title="kit.title" decorative class="w-16 shrink-0 rounded" />
                            <span class="text-sm">{{ kit.title }}</span>
                        </label>
                        <p v-for="slug in staleKits" :key="slug" class="text-xs text-acent-700 dark:text-acent-300">已下架的套件「{{ slug }}」<UButton size="2xs" color="gray" variant="link" label="移除" @click="toggle(form.kitSlugs, slug)" /></p>
                    </fieldset>
                    <fieldset class="space-y-2">
                        <legend class="mb-1 text-sm font-bold">會員專屬優惠券</legend>
                        <p v-if="!choices.coupons.length" class="text-sm text-steel-600 dark:text-steel-300">還沒有「指定會員專屬」的優惠券，請先到<NuxtLink to="/User/MyModel/Coupons" class="underline">優惠券管理</NuxtLink>新增。</p>
                        <label v-for="coupon in couponChoices" :key="coupon.id" class="flex items-center gap-3 rounded-lg p-2 ring-1 ring-steel-200 dark:ring-steel-700" :class="coupon.issue && !form.couponIds.includes(coupon.id) ? 'opacity-60' : 'cursor-pointer'">
                            <input type="checkbox" class="h-4 w-4" :checked="form.couponIds.includes(coupon.id)" :disabled="!!coupon.issue && !form.couponIds.includes(coupon.id)" @change="toggle(form.couponIds, coupon.id)">
                            <span class="min-w-0 text-sm">
                                {{ coupon.name }}<span class="text-steel-600 dark:text-steel-300">（會員看到「{{ coupon.title }}」）</span>
                                <span v-if="coupon.issue" class="block text-xs text-acent-700 dark:text-acent-300">{{ describeCouponIssue(coupon) }}</span>
                            </span>
                        </label>
                        <p v-for="id in staleCoupons" :key="id" class="text-xs text-acent-700 dark:text-acent-300">已刪除的優惠券 #{{ id }}<UButton size="2xs" color="gray" variant="link" label="移除" @click="toggle(form.couponIds, id)" /></p>
                    </fieldset>
                </template>
            </FormSection>
        </div>
    </FormModal>
</template>

<script setup lang="ts">
import useFestivalGiftAPI, { type FestivalGiftChoices } from '~/composables/api/useFestivalGiftAPI'
import { FESTIVAL_GIFT_MODES, type AdminFestivalGift, type FestivalGiftMode } from '~/types/festivalGift'
import { useMyModelStore } from '~/store/useMyModelStore'
import {
    FESTIVAL_COIN_COUPON_LATE_ERROR, FESTIVAL_GIFT_DESCRIPTION_MAX_LENGTH, FESTIVAL_GIFT_MODE_LABELS, FESTIVAL_GIFT_NAME_MAX_LENGTH, FESTIVAL_GIFT_OPTIONS_MAX,
    FESTIVAL_GIFT_SLUG_MAX_LENGTH, FESTIVAL_GIFT_TITLE_MAX_LENGTH, getFestivalCouponSetupIssue, parseFestivalGiftInput,
} from '~/utils/festivalGift'
import { KIT_GIFT_MESSAGE_MAX_LENGTH } from '~/utils/digitalKit'
import { fromCouponPeriod, toCouponPeriod } from '~/utils/coupon'

// 新增／編輯節慶禮：source 有值為編輯；編輯的是複本，儲存成功才把最新清單交給父層
const props = defineProps<{ source: AdminFestivalGift | null }>()
const emit = defineEmits<{ saved: [gifts: AdminFestivalGift[]] }>()
const isOpen = defineModel<boolean>({ default: false })

const { getFestivalGiftChoices, createFestivalGift, updateFestivalGift } = useFestivalGiftAPI()
const { setLoadingState } = useMyModelStore()
const { sendToast } = useMyToast()
const { formatDateYYYYMMDD } = useDate()

function createForm(source: AdminFestivalGift | null) {
    //新活動預設今天開始、14 天後結束
    const today = new Date()
    const period = source ? fromCouponPeriod(source.startsAt, source.endsAt) : { startDate: today, endDate: new Date(today.getFullYear(), today.getMonth(), today.getDate() + 14) }
    return {
        slug: source?.slug ?? '',
        name: source?.name ?? '',
        title: source?.title ?? '',
        description: source?.description ?? '',
        message: source?.message ?? '',
        mode: (source?.mode ?? 'one') as FestivalGiftMode,
        kitSlugs: [...(source?.kitSlugs ?? [])],
        couponIds: [...(source?.couponIds ?? [])],
        isActive: source?.isActive ?? true,
        startDate: period.startDate as Date | null,
        endDate: period.endDate as Date | null,
    }
}
const form = ref(createForm(null))
const { isDirty, markClean } = useFormDirty(() => form.value)
const formError = ref('')

function toggle<T>(list: T[], value: T) {
    const index = list.indexOf(value)
    if (index === -1) list.push(value)
    else list.splice(index, 1)
}

const choices = ref<FestivalGiftChoices | null>(null)
const choicesFailed = ref(false)
//已選但已經不在清單裡的（套件下架、券刪除或改成別的發放方式），讓站長可以移除
const staleKits = computed(() => choices.value ? form.value.kitSlugs.filter(slug => !choices.value!.kits.some(kit => kit.slug === slug)) : [])
//券能不能加入依表單目前的開始日判斷：只送模幣的券開始日不晚於活動開始日就能先加入
const formStartsAt = computed(() => toCouponPeriod(form.value.startDate, null).startsAt)
const couponChoices = computed(() => (choices.value?.coupons ?? []).map(coupon => ({ ...coupon, issue: getFestivalCouponSetupIssue(coupon.issue, coupon.startsAt, formStartsAt.value) })))
type CouponChoice = (typeof couponChoices.value)[number]
//開始日太晚的券附上券的開始日，站長不用另外去查要改到哪天
function describeCouponIssue(coupon: CouponChoice): string {
    if (coupon.issue !== FESTIVAL_COIN_COUPON_LATE_ERROR || !coupon.startsAt) return coupon.issue ?? ''
    return `這張只送模幣的券 ${formatDateYYYYMMDD(coupon.startsAt)} 才開始，晚於節慶禮開始日；把節慶禮開始日改到這天或之後，或把券的開始日提前`
}
const staleCoupons = computed(() => choices.value ? form.value.couponIds.filter(id => !choices.value!.coupons.some(coupon => coupon.id === id)) : [])

watch(isOpen, async (open) => {
    if (!open) return
    form.value = createForm(props.source)
    formError.value = ''
    markClean()
    choices.value = null
    choicesFailed.value = false
    const result = await getFestivalGiftChoices()
    choices.value = result
    choicesFailed.value = !result
})

const { submitting, submit } = useSubmitting(save)
async function save() {
    const { startDate, endDate, ...rest } = form.value
    const parsed = parseFestivalGiftInput({ ...rest, ...toCouponPeriod(startDate, endDate) })
    //開始日改得比已選的只送模幣券還早時先擋下（server 也會檢查）
    const lateCoupon = couponChoices.value.find(coupon => form.value.couponIds.includes(coupon.id) && coupon.issue === FESTIVAL_COIN_COUPON_LATE_ERROR)
    formError.value = parsed.error ?? (lateCoupon ? `優惠券「${lateCoupon.name}」：${describeCouponIssue(lateCoupon)}` : '')
    if (parsed.error !== undefined || lateCoupon) return
    setLoadingState(true)
    const saved = props.source ? await updateFestivalGift(props.source.id, parsed.data) : await createFestivalGift(parsed.data)
    setLoadingState(false)
    if (!saved) return
    emit('saved', saved)
    sendToast({ title: props.source ? '已儲存節慶禮' : '已新增節慶禮', color: 'green', icon: 'i-heroicons-information-circle' })
    isOpen.value = false
}
</script>
