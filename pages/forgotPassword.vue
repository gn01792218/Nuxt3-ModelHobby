<template>
    <div class="flex h-screen w-full items-center justify-center">
        <section class="w-[400px] rounded-lg bg-main-200 p-5 shadow-lg shadow-main-500">
            <h1 class="mb-2 text-2xl font-bold text-steel-900">忘記密碼</h1>
            <template v-if="!sent">
                <p class="mb-4 text-sm text-steel-700">輸入註冊時的 Email，我們會寄一封重設密碼的信給你。</p>
                <form novalidate @submit.prevent="submit">
                    <UFormGroup label="Email" :error="formError || undefined" class="mb-4">
                        <MyInput v-model="email" type="email" autocomplete="email" inputmode="email" placeholder="例如 name@example.com" />
                    </UFormGroup>
                    <UButton type="submit" block label="寄送重設密碼信" color="primary" :loading="submitting" />
                </form>
            </template>
            <template v-else>
                <UAlert color="green" variant="subtle" icon="i-heroicons-envelope" title="已送出申請" class="mb-4">
                    <template #description>
                        如果 {{ sentTo }} 已經註冊，幾分鐘內會收到重設密碼信（也請檢查垃圾郵件匣）。<b>請用這個瀏覽器開啟信中的連結</b>，換其他瀏覽器或裝置開啟會無法重設。
                    </template>
                </UAlert>
                <UButton block label="沒收到？重新寄送" color="primary" variant="outline" :loading="submitting" @click="submit" />
            </template>
            <p class="mt-4 text-sm text-steel-700">用 Google 登入的帳號沒有密碼，請直接用 Google 登入。</p>
            <NuxtLink :to="getLoginRoute(route.query.redirect)" class="mt-4 inline-flex items-center gap-1 text-sm text-main-800 underline">
                <UIcon name="i-heroicons-arrow-left" /> 回登入
            </NuxtLink>
        </section>
    </div>
</template>

<script setup lang="ts">
definePageMeta({
    layout: "login"
})
// 忘記密碼：寄重設密碼信（Supabase 不論 Email 是否註冊都回成功，畫面也不透露帳號是否存在）
const { email, sendPasswordResetEmail } = useAuth()
const route = useRoute()
const sent = ref(false)
const sentTo = ref('')
const formError = ref('')
const submitting = ref(false)

async function submit() {
    const value = email.value.trim()
    formError.value = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? '' : '請輸入正確的 Email'
    if (formError.value || submitting.value) return
    submitting.value = true
    try {
        if (await sendPasswordResetEmail()) {
            sent.value = true
            sentTo.value = value
        }
    } finally {
        submitting.value = false
    }
}
</script>
