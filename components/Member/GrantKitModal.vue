<template>
    <FormModal
        v-model="isOpen"
        title="送數位套件"
        :subtitle="subtitle"
        icon="i-heroicons-cube-transparent"
        submit-label="送出並寄信通知"
        :description="`選一盒數位組裝模型送給勾選的會員（一次最多 ${KIT_GRANT_MAX} 位），已經收過同一盒的會略過，新收到的會收到通知信。`"
        :error="formError"
        :dirty="isDirty"
        :busy="submitting"
        :submit-disabled="!kits?.length"
        @submit="submit"
    >
        <FormSection title="套件" :columns="1">
            <p v-if="kits === null" class="text-sm text-steel-600 dark:text-steel-300" role="status">
                <template v-if="loadFailed">讀取套件失敗，<button type="button" class="text-main-700 underline dark:text-main-300" @click="loadKits">重試</button></template>
                <template v-else>載入中…</template>
            </p>
            <URadioGroup v-else v-model="form.slug" :options="kitOptions" legend="要送的套件" :ui="{ legend: 'sr-only' }" />
        </FormSection>
        <FormSection title="祝福（選填）" :columns="1">
            <UTextarea v-model="form.message" :rows="3" :maxlength="KIT_GIFT_MESSAGE_MAX_LENGTH" placeholder="例如：謝謝你一直以來的支持！" aria-label="祝福" />
            <p class="text-xs text-steel-600 dark:text-steel-300">會出現在通知信與拆禮盒畫面，{{ form.message.length }}/{{ KIT_GIFT_MESSAGE_MAX_LENGTH }} 字</p>
        </FormSection>
    </FormModal>
</template>

<script setup lang="ts">
import useDigitalKitAPI from '~/composables/api/useDigitalKitAPI'
import type { AdminDigitalKit, KitGrantResult } from '~/types/digitalKit'
import type { AdminMember } from '~/types/member'
import { KIT_GIFT_MESSAGE_MAX_LENGTH, KIT_GRANT_MAX, formatKitGrantResult } from '~/utils/digitalKit'
import { getMemberDisplayName } from '~/utils/member'

// 從會員管理送數位套件：server 會再檢查帳號 Email 是否已驗證、略過已收過的會員並寄通知信
const props = defineProps<{ members: AdminMember[] }>()
const emit = defineEmits<{ granted: [result: KitGrantResult] }>()
const isOpen = defineModel<boolean>({ default: false })

const { getAdminKits, grantKit } = useDigitalKitAPI()
const { sendToast } = useMyToast()

const kits = ref<AdminDigitalKit[] | null>(null)
const loadFailed = ref(false)
const form = ref({ slug: '', message: '' })
const formError = ref('')
const { isDirty, markClean } = useFormDirty(() => form.value)

const subtitle = computed(() => {
    const [first] = props.members
    if (!first) return ''
    const name = getMemberDisplayName(first.nickname, first.accountName, first.email)
    return props.members.length > 1 ? `${name} 等 ${props.members.length} 位會員` : name
})
//標出勾選的會員裡已經收過這盒的人數
const selectedIds = computed(() => new Set(props.members.map(member => member.userId)))
const kitOptions = computed(() => (kits.value ?? []).map((kit) => {
    const received = kit.gifts.filter(gift => selectedIds.value.has(gift.userId)).length
    return { value: kit.slug, label: `${kit.title}（${kit.partCount} 個零件）${received ? `・已有 ${received} 位收過` : ''}` }
}))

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
    if (result.length === 1) form.value.slug = result[0]!.slug
    markClean()
}

watch(isOpen, (open) => {
    if (!open) return
    form.value = { slug: '', message: '' }
    formError.value = ''
    markClean()
    loadKits()
})

const { submitting, submit } = useSubmitting(save)
async function save() {
    if (!form.value.slug) {
        formError.value = '請選擇要送的套件'
        return
    }
    if (props.members.length > KIT_GRANT_MAX) {
        formError.value = `一次最多送給 ${KIT_GRANT_MAX} 位會員，請減少勾選`
        return
    }
    if (props.members.some(member => !member.emailVerified)) {
        formError.value = 'Email 未驗證的會員不能送禮，請取消勾選'
        return
    }
    formError.value = ''
    const result = await grantKit(form.value.slug, props.members.map(member => member.userId), form.value.message)
    if (!result) return
    emit('granted', result)
    sendToast({ title: formatKitGrantResult(result), color: result.unavailableUsers ? 'ochre' : 'green', icon: 'i-heroicons-information-circle' })
    markClean()
    isOpen.value = false
}
</script>
