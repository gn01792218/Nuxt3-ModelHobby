<template>
    <main class="mx-auto max-w-xl">
        <SectionTitle title="會員資料" icon="i-heroicons-user-circle" />
        <div v-if="!loaded" class="py-16 text-center text-steel-300" role="status">
            <template v-if="loadFailed">
                <p class="mb-3">載入失敗</p>
                <UButton color="primary" variant="soft" label="重試" @click="load" />
            </template>
            <template v-else>載入中…</template>
        </div>
        <PanelCard v-else tag="form" class="space-y-5" @submit.prevent="submit">
            <div>
                <p class="text-sm text-steel-300">登入帳號</p>
                <p class="mt-1 break-all">{{ user?.email }}</p>
            </div>
            <div>
                <label for="profile-name" class="text-sm text-steel-300">暱稱</label>
                <UInput id="profile-name" v-model="form.name" class="mt-1" :maxlength="MEMBER_NICKNAME_MAX_LENGTH" :placeholder="accountName || '例如：週末塗裝人'" autocomplete="nickname" />
                <p class="mt-1 flex gap-2 text-xs text-steel-300">
                    <span>顯示在頁首；暱稱屬於公開資訊，網站上需要顯示會員名稱的地方會用它，請不要填寫真實姓名、電話等個資，也不能使用「站長」「官方」等容易被誤認為本站人員的名稱。留白會顯示{{ accountName ? `「${accountName}」` : '「會員」' }}。</span>
                    <span class="ml-auto shrink-0 tabular-nums">{{ nameLength }}/{{ MEMBER_NICKNAME_MAX_LENGTH }}</span>
                </p>
            </div>
            <div>
                <label for="profile-bio" class="text-sm text-steel-300">簡介</label>
                <UTextarea id="profile-bio" v-model="form.bio" class="mt-1" :rows="4" autoresize :maxlength="MEMBER_BIO_MAX_LENGTH" placeholder="例如：喜歡 MG、正在練習舊化" />
                <p class="mt-1 flex gap-2 text-xs text-steel-300">
                    <span>只有你和賣家看得到。</span>
                    <span class="ml-auto shrink-0 tabular-nums">{{ bioLength }}/{{ MEMBER_BIO_MAX_LENGTH }}</span>
                </p>
            </div>
            <p v-if="formError" class="text-sm text-acent-300" role="alert">{{ formError }}</p>
            <div class="flex justify-end">
                <UButton type="submit" color="primary" label="儲存" :loading="submitting" :disabled="!isDirty" />
            </div>
        </PanelCard>
        <ConfirmModal
            :model-value="confirmLeave"
            title="離開這一頁？"
            description="剛才修改的資料還沒儲存，離開後會遺失。"
            confirm-label="放棄修改"
            danger
            @update:model-value="(open) => { if (!open) answerLeavePrompt(false) }"
            @confirm="answerLeavePrompt(true)"
        />
    </main>
</template>

<script setup lang="ts">
import useMemberAPI from "~/composables/api/useMemberAPI"
import { MEMBER_BIO_MAX_LENGTH, MEMBER_NICKNAME_MAX_LENGTH, parseMemberProfileInput } from "~/utils/member"

// 會員資料（限登入）：自己的暱稱與簡介；暱稱顯示在頁首，簡介只給本人與站長看
const { user } = useUser()
const { profile, accountName, loadProfile, setProfile } = useMyProfile()
const { updateMyProfile } = useMemberAPI()
const { siteSettings } = useSiteSettings()
const { sendToast } = useMyToast()

const form = ref({ name: '', bio: '' })
const loaded = ref(false)
const loadFailed = ref(false)
const formError = ref('')
const { isDirty, markClean } = useFormDirty(() => form.value)
const { submitting, submit } = useSubmitting(save)
const nameLength = computed(() => Array.from(form.value.name.trim()).length)
const bioLength = computed(() => Array.from(form.value.bio.trim()).length)

async function load() {
    loadFailed.value = false
    const result = await loadProfile({ force: true })
    loadFailed.value = !result
    if (!result) return
    form.value = { ...result }
    markClean()
    loaded.value = true
}
onMounted(load)

//有未儲存的修改時，換頁先確認（跟表單彈窗共用同一套換頁保護）
const { setDirty, pendingLeave, answerLeave } = useUnsavedChanges()
const leaveOwner = Symbol('profile-form')
const confirmLeave = ref(false)
watch(isDirty, dirty => setDirty(leaveOwner, dirty), { immediate: true })
//送出中直接留在原頁，存完再走
watch(() => pendingLeave.value?.owner === leaveOwner, (mine) => {
    if (!mine) return
    if (submitting.value) answerLeave(false)
    else confirmLeave.value = true
})
function answerLeavePrompt(leave: boolean) {
    if (!confirmLeave.value) return
    confirmLeave.value = false
    if (leave) setDirty(leaveOwner, false)
    answerLeave(leave)
}
onBeforeUnmount(() => {
    setDirty(leaveOwner, false)
    if (pendingLeave.value?.owner === leaveOwner) answerLeave(false)
})

async function save() {
    //送出前先在前端檢查，規則跟 server 相同
    const input = parseMemberProfileInput(form.value, [siteSettings.value.siteName, siteSettings.value.shortName], profile.value?.name ?? '')
    formError.value = input.error ?? ''
    if (input.error !== undefined) return
    const result = await updateMyProfile(input.data)
    if (!result) return
    setProfile(result)
    form.value = { ...result }
    markClean()
    sendToast({ title: '已儲存會員資料', color: 'green', icon: 'i-heroicons-check-circle' })
}

usePageSeo(() => ({ title: '會員資料' }))
</script>
