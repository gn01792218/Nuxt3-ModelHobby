<template>
    <FormModal
        v-model="isOpen"
        :title="source ? '編輯洞洞樂' : '新增洞洞樂'"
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
                <MyFormGroup :label="`名稱（只有你看得到，最多 ${POKE_NAME_MAX_LENGTH} 字）`">
                    <MyInput v-model="form.name" :maxlength="POKE_NAME_MAX_LENGTH" placeholder="例如：2027 新年第一盤" />
                </MyFormGroup>
                <MyFormGroup :label="`盤面標題（會員看到，最多 ${POKE_TITLE_MAX_LENGTH} 字）`">
                    <MyInput v-model="form.title" :maxlength="POKE_TITLE_MAX_LENGTH" placeholder="例如：新春洞洞樂" />
                </MyFormGroup>
                <MyFormGroup :label="`說明（選填，顯示在海報下方，最多 ${POKE_DESCRIPTION_MAX_LENGTH} 字）`" class="sm:col-span-full">
                    <UTextarea v-model="form.description" :rows="2" autoresize :maxlength="POKE_DESCRIPTION_MAX_LENGTH" placeholder="例如：頭獎是 MG 獨角獸鋼彈！一起來戳吧" />
                </MyFormGroup>
            </FormSection>

            <FormSection title="海報圖（選填）" :hint="`${POKE_POSTER_SPEC.hint}；沒放就用內建的懷舊放射光芒版型`" :columns="1">
                <div class="flex flex-wrap items-center gap-3">
                    <div class="aspect-[12/5] w-48 overflow-hidden rounded-lg bg-ochre-100 ring-1 ring-steel-200 dark:ring-steel-700">
                        <img v-if="posterPreview" :src="posterPreview" alt="海報預覽" class="h-full w-full object-cover">
                        <span v-else class="grid h-full place-items-center text-xs font-bold text-earth-700">內建版型</span>
                    </div>
                    <FileInput :accept="MANAGED_IMAGE_ACCEPT" label="選擇海報圖" @select="files => pickPoster(files[0])" />
                    <UButton v-if="posterPreview" color="gray" variant="soft" size="sm" label="改用內建版型" @click="removePoster" />
                </div>
            </FormSection>

            <FormSection title="盤面" :hint="locked ? '已經開盤，洞數與獎品已排進洞裡，不能再改（實體獎品的兌換期限與說明仍可修改）' : '獎品以外的洞都是銘謝惠顧'">
                <MyFormGroup :label="`洞數（${POKE_HOLE_MIN}～${POKE_HOLE_MAX}）`">
                    <MyInput v-model="form.holeCount" type="number" inputmode="numeric" :min="POKE_HOLE_MIN" :max="POKE_HOLE_MAX" :disabled="locked" />
                    <div class="mt-1 flex flex-wrap gap-1">
                        <UButton v-for="count in HOLE_PRESETS" :key="count" size="2xs" color="gray" variant="soft" :label="`${count} 洞`" :disabled="locked" @click="form.holeCount = count" />
                    </div>
                </MyFormGroup>
                <MyFormGroup label="每人這一盤最多戳幾洞（留空不限）">
                    <MyInput v-model="form.perUserLimit" type="number" inputmode="numeric" min="1" :max="POKE_HOLE_MAX" placeholder="不限" />
                </MyFormGroup>
            </FormSection>

            <FormSection :title="`獎項（最多 ${POKE_PRIZES_MAX} 個，第一個會做成頭獎貼紙）`" :columns="1">
                <p v-if="!locked && !choices" class="text-sm text-steel-600 dark:text-steel-300" role="status">{{ choicesFailed ? '讀取套件與優惠券失敗，請關閉後再試一次' : '讀取中…' }}</p>
                <ol class="space-y-2">
                    <li v-for="(prize, index) in form.prizes" :key="prize.key">
                        <PokePrizeFields v-model="form.prizes[index]!" :label="`第 ${index + 1} 個獎項`" :choices="choices" :locked="locked" :tier-placeholder="DEFAULT_TIERS[index] ?? '獎項'" :issue="locked ? source?.prizes.find(item => item.id === prize.id)?.issue : null">
                            <template v-if="!locked" #actions>
                                <UButton size="xs" color="gray" variant="ghost" icon="i-heroicons-arrow-up" :disabled="index === 0" :aria-label="`第 ${index + 1} 個獎項往上移`" @click="move(index, -1)" />
                                <UButton size="xs" color="gray" variant="ghost" icon="i-heroicons-trash" :aria-label="`刪除第 ${index + 1} 個獎項`" @click="form.prizes.splice(index, 1)" />
                            </template>
                            <template v-else-if="prize.isBoost" #actions><span class="rounded bg-acent-100 px-1.5 text-xs font-bold text-acent-800 dark:bg-acent-900 dark:text-acent-100">加碼</span></template>
                        </PokePrizeFields>
                    </li>
                </ol>
                <div class="flex flex-wrap items-center gap-3">
                    <UButton v-if="!locked" size="sm" color="gray" variant="soft" icon="i-heroicons-plus" label="新增獎項" :disabled="form.prizes.length >= POKE_PRIZES_MAX" @click="addPrize" />
                    <p class="text-sm font-bold" :class="missCount < 0 ? 'text-acent-700 dark:text-acent-300' : 'text-steel-700 dark:text-steel-200'">
                        獎品 {{ prizeTotal }} 個、銘謝惠顧 {{ Math.max(0, missCount) }} 洞<template v-if="holeCountNumber">（中獎率約 {{ winRate }}%）</template>
                        <template v-if="missCount < 0">：獎品比洞還多</template>
                    </p>
                </div>
                <p class="text-xs text-steel-600 dark:text-steel-300">實體獎品會自動附到得主下一筆需要寄送或面交的訂單一起寄出，買家自己取消或逾期未付款就作廢；過了兌換期限還沒下單也會失效。優惠券只能選「指定會員專屬」的券；同一位會員再戳中已經有的券，或套件限量送完時，會記成「待站長處理」由你另外補償。</p>
            </FormSection>

            <FormSection title="最後一洞獎（選填）" :hint="lastHint" :columns="1">
                <UCheckbox v-model="lastEnabled" label="戳開最後一洞的人另外再送一個獎" :disabled="lastLocked" />
                <PokePrizeFields v-if="lastEnabled && form.lastPrize" v-model="form.lastPrize" label="最後一洞獎" :choices="choices" :locked="lastLocked" :show-quantity="false" :show-grand="false" :tier-placeholder="POKE_LAST_PRIZE_DEFAULT_TIER" />
            </FormSection>
        </div>
    </FormModal>
</template>

<script setup lang="ts">
import usePokeGameAPI from '~/composables/api/usePokeGameAPI'
import { useMyModelStore } from '~/store/useMyModelStore'
import type { AdminPokeBoard, PokeChoices } from '~/types/pokeGame'
import { MANAGED_IMAGE_ACCEPT, MANAGED_IMAGE_MAX_BYTES, MANAGED_IMAGE_MIME_TYPES } from '~/utils/managedImage'
import {
    parsePokeBoardInput, parsePokeBoardOpenEditableInput, POKE_DESCRIPTION_MAX_LENGTH, POKE_HOLE_MAX, POKE_HOLE_MIN, POKE_NAME_MAX_LENGTH,
    POKE_LAST_PRIZE_DEFAULT_TIER, POKE_POSTER_SPEC, POKE_PRIZES_MAX, POKE_TITLE_MAX_LENGTH,
} from '~/utils/pokeGame'
import { createPokePrizeForm, toPokeFormNumber, toPokePrizePayload, type PokePrizeForm } from '~/utils/pokePrizeForm'

// 新增／編輯洞洞樂：source 有值為編輯；編輯的是複本，儲存成功才把最新清單交給父層
// 開盤後洞數與獎品已經排進洞裡（鎖定），只能改名稱、標題、說明、海報、每人上限、實體獎品的兌換期限與說明，以及還沒送出的最後一洞獎；海報圖在按下儲存時才上傳，儲存失敗就刪掉剛上傳的
const props = defineProps<{ source: AdminPokeBoard | null }>()
const emit = defineEmits<{ saved: [boards: AdminPokeBoard[]] }>()
const isOpen = defineModel<boolean>({ default: false })

const { getPokeChoices, createPokeBoard, updatePokeBoard, uploadPokePoster, deleteUnusedPokePosters } = usePokeGameAPI()
const { setLoadingState } = useMyModelStore()
const { sendToast } = useMyToast()
const { toSiteImageSrc } = useSiteSettings()

const HOLE_PRESETS = [12, 35, 50, 70, 100]
const DEFAULT_TIERS = ['頭獎', '二獎', '三獎', '四獎', '五獎', '六獎', '七獎', '八獎', '九獎', '十獎']
function createForm(source: AdminPokeBoard | null) {
    const regular = source?.prizes.filter(prize => !prize.isLastHole) ?? [{ tier: '頭獎', type: 'physical' as const, quantity: 1, isGrand: true }, { tier: '二獎', type: 'coupon' as const, quantity: 3 }]
    const last = source?.prizes.find(prize => prize.isLastHole)
    return {
        name: source?.name ?? '',
        title: source?.title ?? '',
        description: source?.description ?? '',
        posterUrl: source?.posterUrl ?? '',
        holeCount: (source?.holeCount ?? 35) as number | string | null,
        perUserLimit: (source?.perUserLimit ?? null) as number | string | null,
        prizes: regular.map(prize => createPokePrizeForm(prize)),
        lastPrize: (last ? createPokePrizeForm(last) : null) as PokePrizeForm | null,
    }
}
const form = ref(createForm(null))
const { isDirty, markClean } = useFormDirty(() => ({ ...form.value, poster: posterFile.value?.name ?? null }))
const formError = ref('')
const locked = computed(() => !!props.source && props.source.status !== 'draft')
//最後一洞獎：開盤後、還沒送出前都能改；已經送出或這一盤結束就鎖住
const lastLocked = computed(() => !!props.source && (props.source.status === 'closed' || props.source.lastPrizeAwarded))
const lastEnabled = computed({
    get: () => !!form.value.lastPrize,
    set: (value) => { form.value.lastPrize = value ? createPokePrizeForm({ tier: POKE_LAST_PRIZE_DEFAULT_TIER }) : null },
})
const lastHint = computed(() => props.source?.lastPrizeAwarded ? '已經送出，只能改實體獎品的兌換期限與說明' : '不排進洞裡，戳開最後一洞的人除了洞裡的獎，再多拿這個；開盤後還沒戳完前都能新增或修改，站長手動結束的盤不發')

const holeCountNumber = computed(() => toPokeFormNumber(form.value.holeCount) ?? 0)
const prizeTotal = computed(() => form.value.prizes.reduce((sum, prize) => sum + (toPokeFormNumber(prize.quantity) || 0), 0))
const missCount = computed(() => holeCountNumber.value - prizeTotal.value)
const winRate = computed(() => holeCountNumber.value ? Math.round(Math.min(prizeTotal.value, holeCountNumber.value) / holeCountNumber.value * 100) : 0)

const choices = ref<PokeChoices | null>(null)
const choicesFailed = ref(false)

function addPrize() {
    form.value.prizes.push(createPokePrizeForm({ tier: DEFAULT_TIERS[form.value.prizes.length] ?? '' }))
}
function move(index: number, offset: number) {
    const [item] = form.value.prizes.splice(index, 1)
    if (item) form.value.prizes.splice(index + offset, 0, item)
}

// 海報：先預覽，儲存時才上傳
const posterFile = ref<File | null>(null)
const posterObjectUrl = ref('')
const posterPreview = computed(() => posterObjectUrl.value || (form.value.posterUrl ? toSiteImageSrc(form.value.posterUrl) : ''))
function clearPosterFile() {
    if (posterObjectUrl.value) URL.revokeObjectURL(posterObjectUrl.value)
    posterObjectUrl.value = ''
    posterFile.value = null
}
function pickPoster(file: File | undefined) {
    if (!file) return
    if (!MANAGED_IMAGE_MIME_TYPES.includes(file.type)) {
        formError.value = '海報只接受 PNG、JPG、WebP 圖片'
        return
    }
    if (file.size > MANAGED_IMAGE_MAX_BYTES) {
        formError.value = '海報圖不能超過 2MB'
        return
    }
    formError.value = ''
    clearPosterFile()
    posterFile.value = file
    posterObjectUrl.value = URL.createObjectURL(file)
}
function removePoster() {
    clearPosterFile()
    form.value.posterUrl = ''
}

watch(isOpen, async (open) => {
    if (!open) {
        clearPosterFile()
        return
    }
    form.value = createForm(props.source)
    formError.value = ''
    clearPosterFile()
    markClean()
    if (locked.value && lastLocked.value) return
    choices.value = null
    choicesFailed.value = false
    const result = await getPokeChoices()
    choices.value = result
    choicesFailed.value = !result
})

function toPayload(posterUrl: string) {
    const { prizes, lastPrize, holeCount, perUserLimit, ...rest } = form.value
    //已經送出（或鎖住）的最後一洞獎不送內容，只跟一般獎項一樣送兌換期限與說明
    const redeemTargets = [...prizes, ...(lastPrize && lastLocked.value ? [lastPrize] : [])]
    return {
        ...rest,
        posterUrl,
        holeCount: toPokeFormNumber(holeCount),
        perUserLimit: toPokeFormNumber(perUserLimit),
        prizes: prizes.map(toPokePrizePayload),
        ...(lastLocked.value ? {} : { lastPrize: lastPrize ? { ...toPokePrizePayload(lastPrize), quantity: 1, isGrand: false } : null }),
        //開盤後只送實體獎品的兌換期限與說明
        prizeRedeems: redeemTargets.flatMap(prize => prize.type === 'physical' && prize.id ? [{ id: prize.id, redeemBy: toPokePrizePayload(prize).redeemBy, redeemNote: prize.redeemNote }] : []),
    }
}

const { submitting, submit } = useSubmitting(save)
async function save() {
    //先用目前的海報網址檢查其他欄位，有錯就不上傳圖片
    const check = locked.value ? parsePokeBoardOpenEditableInput(toPayload(form.value.posterUrl)) : parsePokeBoardInput(toPayload(form.value.posterUrl))
    formError.value = check.error ?? ''
    if (check.error !== undefined) return
    setLoadingState(true)
    let uploaded = ''
    if (posterFile.value) {
        uploaded = await uploadPokePoster(posterFile.value, posterFile.value.name) ?? ''
        if (!uploaded) {
            setLoadingState(false)
            return
        }
    }
    const payload = { ...check.data, posterUrl: uploaded || check.data.posterUrl }
    const saved = props.source ? await updatePokeBoard(props.source.id, payload) : await createPokeBoard(payload as never)
    setLoadingState(false)
    if (!saved) {
        if (uploaded) void deleteUnusedPokePosters([uploaded])
        return
    }
    emit('saved', saved)
    sendToast({ title: props.source ? '已儲存洞洞樂' : '已新增洞洞樂', color: 'green', icon: 'i-heroicons-information-circle' })
    markClean()
    isOpen.value = false
}
</script>
