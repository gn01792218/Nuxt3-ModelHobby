<template>
    <FormModal
        v-model="isOpen"
        title="送數位套件"
        :subtitle="subtitle"
        icon="i-heroicons-cube-transparent"
        submit-label="送出並寄信通知"
        :description="`選一盒數位組裝模型送給勾選的會員（每人一盒，一次最多 ${KIT_GRANT_MAX} 位），已經有這盒的會員會再多一份，可以做不同的塗裝；收到的會員會收到通知信。`"
        :error="formError"
        :dirty="isDirty"
        :busy="submitting"
        :submit-disabled="!grantableKits.length"
        @submit="submit"
    >
        <FormSection title="套件" :columns="1">
            <p v-if="kits === null" class="text-sm text-steel-600 dark:text-steel-300" role="status">
                <template v-if="loadFailed">讀取套件失敗，<button type="button" class="text-main-700 underline dark:text-main-300" @click="loadKits">重試</button></template>
                <template v-else>載入中…</template>
            </p>
            <p v-else-if="!grantableKits.length" class="text-sm text-steel-600 dark:text-steel-300">目前沒有可以送的套件。</p>
            <fieldset v-else class="grid gap-2 sm:grid-cols-2">
                <legend class="sr-only">要送的套件</legend>
                <label
                    v-for="kit in grantableKits"
                    :key="kit.slug"
                    class="flex gap-3 rounded-lg border p-2 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-main-500"
                    :class="[
                        form.slug === kit.slug ? 'border-main-500 bg-main-50 dark:bg-main-950/40' : 'border-steel-200 hover:border-steel-400 dark:border-steel-700',
                        kit.remaining === 0 ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
                    ]"
                >
                    <input v-model="form.slug" type="radio" name="grant-kit" :value="kit.slug" :disabled="kit.remaining === 0" class="sr-only">
                    <DigitalKitBoxArt :slug="kit.slug" :title="kit.title" decorative class="w-24 shrink-0 rounded" />
                    <span class="min-w-0 space-y-1 text-sm">
                        <TruncateText tag="span" class="block font-bold text-steel-900 dark:text-steel-50" :text="kit.title" />
                        <DigitalKitDifficulty :value="kit.difficulty" tone="adaptive" />
                        <span class="block text-xs text-steel-600 dark:text-steel-300">{{ kit.partCount }} 個零件・{{ stockText(kit) }}</span>
                    </span>
                </label>
            </fieldset>
        </FormSection>
        <FormSection v-if="selectedKit" title="勾選的會員目前有幾盒" :columns="1">
            <ul class="max-h-40 space-y-1 overflow-y-auto text-sm">
                <li v-for="member in memberCounts" :key="member.userId" class="flex items-center justify-between gap-3">
                    <TruncateText tag="span" class="min-w-0 text-steel-700 dark:text-steel-200" :text="member.name" />
                    <span class="shrink-0 text-xs" :class="member.count ? 'font-bold text-ochre-700 dark:text-ochre-300' : 'text-steel-600 dark:text-steel-300'">
                        {{ member.count ? `已有 ${member.count} 盒` : '還沒有' }}
                    </span>
                </li>
            </ul>
            <p v-if="shortage" class="text-xs font-bold text-acent-700 dark:text-acent-300" role="alert">{{ shortage }}</p>
        </FormSection>
        <FormSection title="祝福（選填）" :columns="1">
            <UTextarea v-model="form.message" :rows="3" :maxlength="KIT_GIFT_MESSAGE_MAX_LENGTH" placeholder="例如：謝謝你一直以來的支持！" aria-label="祝福" />
            <p class="text-xs text-steel-600 dark:text-steel-300">會出現在通知信與拆禮盒畫面，{{ form.message.length }}/{{ KIT_GIFT_MESSAGE_MAX_LENGTH }} 字</p>
        </FormSection>
    </FormModal>
    <ConfirmModal
        v-model="confirmOpen"
        title="有會員已經有這盒了"
        :description="`${owners.length} 位會員已經有「${selectedKit?.title ?? ''}」，送出後會再多一盒。確定要送嗎？`"
        confirm-label="確定再送一盒"
        :loading="submitting"
        @confirm="send"
    >
        <ul class="max-h-40 space-y-1 overflow-y-auto text-sm text-steel-600 dark:text-steel-300">
            <li v-for="member in owners" :key="member.userId">{{ member.name }}：已有 {{ member.count }} 盒</li>
        </ul>
    </ConfirmModal>
</template>

<script setup lang="ts">
import useDigitalKitAPI from '~/composables/api/useDigitalKitAPI'
import type { AdminDigitalKit, KitGrantResult } from '~/types/digitalKit'
import type { AdminMember } from '~/types/member'
import { KIT_GIFT_MESSAGE_MAX_LENGTH, KIT_GRANT_MAX, formatKitGrantResult, getKitStockRemaining } from '~/utils/digitalKit'
import { getMemberDisplayName } from '~/utils/member'

// 從會員管理送數位套件：列出每位勾選會員已經有幾盒，有人已經有就先確認再送；套件限量不夠時前端先擋
// server 會再檢查帳號 Email 是否已驗證與剩下的限量，並寄通知信
const props = defineProps<{ members: AdminMember[] }>()
const emit = defineEmits<{ granted: [result: KitGrantResult] }>()
const isOpen = defineModel<boolean>({ default: false })

const { getAdminKits, grantKit } = useDigitalKitAPI()
const { sendToast } = useMyToast()

const kits = ref<AdminDigitalKit[] | null>(null)
const loadFailed = ref(false)
const form = ref({ slug: '', message: '' })
const formError = ref('')
const confirmOpen = ref(false)
const { isDirty, markClean } = useFormDirty(() => form.value)

const subtitle = computed(() => {
    const [first] = props.members
    if (!first) return ''
    const name = getMemberDisplayName(first.nickname, first.accountName, first.email)
    return props.members.length > 1 ? `${name} 等 ${props.members.length} 位會員` : name
})

//已下架的套件只能收回，不能送
const grantableKits = computed(() => (kits.value ?? []).filter(kit => !kit.retired).map(kit => ({
    ...kit,
    remaining: getKitStockRemaining(kit.stockLimit, kit.gifts.length),
})))
const selectedKit = computed(() => grantableKits.value.find(kit => kit.slug === form.value.slug) ?? null)

function stockText(kit: { stockLimit: number | null, remaining: number | null }) {
    if (kit.remaining === null) return '不限量'
    return kit.remaining ? `限量 ${kit.stockLimit} 盒，剩 ${kit.remaining} 盒` : `限量 ${kit.stockLimit} 盒，已送完`
}

const memberCounts = computed(() => props.members.map(member => ({
    userId: member.userId,
    name: getMemberDisplayName(member.nickname, member.accountName, member.email),
    count: selectedKit.value?.gifts.filter(gift => gift.userId === member.userId).length ?? 0,
})))
const owners = computed(() => memberCounts.value.filter(member => member.count > 0))
const shortage = computed(() => {
    const remaining = selectedKit.value?.remaining
    if (remaining === null || remaining === undefined || props.members.length <= remaining) return ''
    return remaining ? `這盒只剩 ${remaining} 盒，不夠送給 ${props.members.length} 位會員，請減少勾選或到「數位套件」調高限量` : '這盒已經送完了，可以到「數位套件」調高限量'
})

let requestId = 0
async function loadKits() {
    const current = ++requestId
    kits.value = null
    loadFailed.value = false
    const result = await getAdminKits()
    if (current !== requestId || !isOpen.value) return
    if (!result) {
        loadFailed.value = true
        return
    }
    kits.value = result
    const available = grantableKits.value.filter(kit => kit.remaining !== 0)
    if (available.length === 1) form.value.slug = available[0]!.slug
    markClean()
}

watch(isOpen, (open) => {
    if (!open) return
    form.value = { slug: '', message: '' }
    formError.value = ''
    markClean()
    loadKits()
})

function validate(): string {
    if (!selectedKit.value) return '請選擇要送的套件'
    if (props.members.length > KIT_GRANT_MAX) return `一次最多送給 ${KIT_GRANT_MAX} 位會員，請減少勾選`
    if (props.members.some(member => !member.emailVerified)) return 'Email 未驗證的會員不能送禮，請取消勾選'
    return shortage.value
}

const { submitting, submit: send } = useSubmitting(grant)
//按送出：先檢查，有人已經有這盒就跳確認，沒有就直接送
function submit() {
    formError.value = validate()
    if (formError.value) return
    if (owners.value.length) confirmOpen.value = true
    else send()
}

async function grant() {
    const result = await grantKit(form.value.slug, props.members.map(member => member.userId), form.value.message)
    confirmOpen.value = false
    if (!result) return
    emit('granted', result)
    sendToast({ title: formatKitGrantResult(result), color: result.unavailableUsers ? 'ochre' : 'green', icon: 'i-heroicons-information-circle' })
    markClean()
    isOpen.value = false
}
</script>
