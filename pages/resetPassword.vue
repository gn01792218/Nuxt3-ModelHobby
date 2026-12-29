<template>
    <div class="flex h-screen w-full items-center justify-center">
        <section class="w-[400px] rounded-lg bg-main-200 p-5 shadow-lg shadow-main-500">
            <h1 class="mb-4 text-2xl font-bold text-steel-900">設定新密碼</h1>
            <p v-if="state === 'checking'" class="py-6 text-center text-sm text-steel-700">確認連結中…</p>
            <template v-else-if="state === 'invalid'">
                <UAlert color="red" variant="subtle" icon="i-heroicons-exclamation-circle" title="無法使用這個連結" :description="invalidReason" class="mb-4" />
                <UButton block :to="FORGOT_PASSWORD_PATH" label="重新申請重設密碼" color="primary" />
            </template>
            <form v-else novalidate @submit.prevent="submit">
                <UFormGroup label="新密碼" class="mb-3">
                    <MyInput v-model="newPassword" type="password" autocomplete="new-password" />
                </UFormGroup>
                <UFormGroup label="再輸入一次新密碼" :error="formError || undefined" class="mb-4">
                    <MyInput v-model="confirmPassword" type="password" autocomplete="new-password" />
                </UFormGroup>
                <UButton type="submit" block label="儲存新密碼" color="primary" :loading="submitting" />
            </form>
        </section>
    </div>
</template>

<script setup lang="ts">
definePageMeta({
    layout: "login"
})
// 設定新密碼：從重設密碼信的連結進來，Supabase 用網址上的 code 換到登入狀態後才能改密碼
// 連結要在申請重設的同一個瀏覽器開啟（Supabase 預設的 PKCE 驗證會比對這個瀏覽器存的驗證碼），換裝置開啟或連結過期時說明原因並引導重新申請
const supabase = useSupabaseClient()
const { updatePassword } = useAuth()
const { sendToast } = useMyToast()
const route = useRoute()

const state = ref<'checking' | 'ready' | 'invalid'>('checking')
const invalidReason = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const formError = ref('')
const submitting = ref(false)
//進頁面時網址上的參數（換到登入狀態後 Supabase 可能會把 code 從網址拿掉，先記下來）
const hadCode = typeof route.query.code === 'string'
const queryError = typeof route.query.error_code === 'string' ? route.query.error_code : null

onMounted(async () => {
    //連結過期等錯誤，Supabase 可能放在 query 或 #hash
    const linkError = queryError ?? new URLSearchParams(window.location.hash.slice(1)).get('error_code')
    if (linkError) return markInvalid(linkError === 'otp_expired' ? '這個連結已過期或已經用過，請重新申請重設密碼。' : '這個連結無法使用，請重新申請重設密碼。')
    if (!hadCode) return markInvalid('請從重設密碼信中的連結開啟這個頁面。')
    //getSession 會等 Supabase 處理完網址上的 code 才回傳
    const { data } = await supabase.auth.getSession()
    if (data.session) state.value = 'ready'
    else markInvalid('連結已失效，或不是用申請重設的同一個瀏覽器開啟。請在這個瀏覽器重新申請，並用這個瀏覽器開啟新的信件連結。')
})

function markInvalid(reason: string) {
    invalidReason.value = reason
    state.value = 'invalid'
}

async function submit() {
    if (!newPassword.value) formError.value = '請輸入新密碼'
    else if (newPassword.value !== confirmPassword.value) formError.value = '兩次輸入的新密碼不一樣'
    else formError.value = ''
    if (formError.value || submitting.value) return
    submitting.value = true
    try {
        if (!(await updatePassword(newPassword.value))) return
        sendToast({ title: '密碼已更新，已幫你登入', icon: 'i-heroicons-check-circle', color: 'green' })
        await navigateTo('/', { replace: true })
    } finally {
        submitting.value = false
    }
}
</script>
