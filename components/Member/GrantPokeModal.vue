<template>
    <FormModal
        v-model="isOpen"
        title="發洞洞樂次數"
        :subtitle="subtitle"
        icon="i-heroicons-squares-plus"
        submit-label="發送"
        :description="`給勾選的會員每人加幾次戳洞機會（一次最多 ${POKE_CHANCE_GRANT_USERS_MAX} 位、每人最多 ${POKE_CHANCE_GRANT_MAX} 次），例如活動補償或送老客人；次數不會過期。不寄通知信。`"
        :error="formError"
        :dirty="isDirty"
        :busy="submitting"
        @submit="submit"
    >
        <FormSection :columns="1">
            <MyFormGroup label="每人加幾次">
                <MyInput v-model="form.amount" type="number" inputmode="numeric" min="1" :max="POKE_CHANCE_GRANT_MAX" />
            </MyFormGroup>
            <MyFormGroup :label="`備註（選填，只有你看得到，最多 ${POKE_CHANCE_NOTE_MAX_LENGTH} 字）`">
                <MyInput v-model="form.note" :maxlength="POKE_CHANCE_NOTE_MAX_LENGTH" placeholder="例如：出貨延遲補償" />
            </MyFormGroup>
            <p v-if="unverified" class="text-xs font-bold text-ochre-700 dark:text-ochre-300" role="note">有 {{ unverified }} 位會員 Email 還沒驗證，不會收到次數（驗證後才能戳洞）。</p>
            <p v-if="!siteSettings.pokeGameEnabled" class="text-xs text-steel-600 dark:text-steel-300" role="note">洞洞樂目前沒有開放，次數會先存著，開放後就能用。</p>
        </FormSection>
    </FormModal>
</template>

<script setup lang="ts">
import usePokeGameAPI from '~/composables/api/usePokeGameAPI'
import type { AdminMember } from '~/types/member'
import { describeMemberTargets } from '~/utils/member'
import { parsePokeChanceGrantInput, POKE_CHANCE_GRANT_MAX, POKE_CHANCE_GRANT_USERS_MAX, POKE_CHANCE_NOTE_MAX_LENGTH } from '~/utils/pokeGame'

// 從會員管理手動發洞洞樂次數：server 只發給 Email 已驗證、沒被刪除的帳號
const props = defineProps<{ members: AdminMember[] }>()
const emit = defineEmits<{ granted: [] }>()
const isOpen = defineModel<boolean>({ default: false })

const { grantPokeChances } = usePokeGameAPI()
const { sendToast } = useMyToast()
const { siteSettings } = useSiteSettings()

const form = ref({ amount: 1 as number | string | null, note: '' })
const formError = ref('')
const { isDirty, markClean } = useFormDirty(() => form.value)
const subtitle = computed(() => describeMemberTargets(props.members))
const unverified = computed(() => props.members.filter(member => !member.emailVerified).length)

watch(isOpen, (open) => {
    if (!open) return
    form.value = { amount: 1, note: '' }
    formError.value = ''
    markClean()
})

const { submitting, submit } = useSubmitting(async () => {
    const amount = form.value.amount === null || form.value.amount === '' ? null : Number(form.value.amount)
    const parsed = parsePokeChanceGrantInput({ userIds: props.members.map(member => member.userId), amount, note: form.value.note })
    formError.value = parsed.error ?? ''
    if (parsed.error !== undefined) return
    const result = await grantPokeChances(parsed.data)
    if (!result) return
    emit('granted')
    const skipped = result.unavailableUsers ? `，${result.unavailableUsers} 位 Email 未驗證或帳號已刪除沒有發送` : ''
    sendToast({ title: `已發給 ${result.granted} 位會員每人 ${parsed.data.amount} 次${skipped}`, color: result.unavailableUsers ? 'ochre' : 'green', icon: 'i-heroicons-information-circle' })
    markClean()
    isOpen.value = false
})
</script>
