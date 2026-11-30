<template>
    <div class="w-full h-screen flex justify-center items-center">
        <section class="w-[400px] bg-primary-200 p-5 rounded-lg shadow-lg shadow-primary-500">
            <h1 class="text-2xl font-bold mb-5">User SignUp</h1>
            <MyInput class="w-full mb-2" type="email" placeholder="帳號" v-model="email" required />
            <MyInput class="w-full mb-2" type="password" placeholder="密碼" v-model="password" autocomplete="true" required />
            <MyInput class="w-full mb-2" type="text" placeholder="名稱(非必填)" v-model="name" />
            <!-- 蜂蜜罐：移出畫面、不可聚焦，真人不會填；自動填表的機器人填了就不送出註冊 -->
            <div class="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden="true">
                <label>網站<input v-model="honeypot" type="text" name="website" tabindex="-1" autocomplete="off"></label>
            </div>
            <UButton class="w-full flex items-center justify-center mb-5" label="註冊" color="primary" @click="signUp" />
            <p class="text-gray-500 mt-1 mb-5">
                已經有帳號了?
            </p>
            <UButton class="w-full flex items-center justify-center mb-2" label="Login" color="secondary" variant="outline" @click="login" />
             <div class="w-full flex flex-col justify-around items-center mb-5">
                <UButton class="w-full flex items-center justify-center" color="white" variant="ghost" @click="loginWithGoogle">
                    <svg xmlns="http://www.w3.org/2000/svg" x="0px" y="0px" width="20" height="20"
                        viewBox="0 0 48 48">
                        <path fill="#fbc02d"
                            d="M43.611,20.083H42V20H24v8h11.303c-1.649,4.657-6.08,8-11.303,8c-6.627,0-12-5.373-12-12	s5.373-12,12-12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C12.955,4,4,12.955,4,24s8.955,20,20,20	s20-8.955,20-20C44,22.659,43.862,21.35,43.611,20.083z">
                        </path>
                        <path fill="#e53935"
                            d="M6.306,14.691l6.571,4.819C14.655,15.108,18.961,12,24,12c3.059,0,5.842,1.154,7.961,3.039	l5.657-5.657C34.046,6.053,29.268,4,24,4C16.318,4,9.656,8.337,6.306,14.691z">
                        </path>
                        <path fill="#4caf50"
                            d="M24,44c5.166,0,9.86-1.977,13.409-5.192l-6.19-5.238C29.211,35.091,26.715,36,24,36	c-5.202,0-9.619-3.317-11.283-7.946l-6.522,5.025C9.505,39.556,16.227,44,24,44z">
                        </path>
                        <path fill="#1565c0"
                            d="M43.611,20.083L43.595,20L42,20H24v8h11.303c-0.792,2.237-2.231,4.166-4.087,5.571	c0.001-0.001,0.002-0.001,0.003-0.002l6.19,5.238C36.971,39.205,44,34,44,24C44,22.659,43.862,21.35,43.611,20.083z">
                        </path>
                    </svg>
                </UButton>
            </div>
            <UButton class="block ml-auto" icon="i-heroicons-home-solid" size="sm" color="primary" variant="outline" :trailing="false">
                <NuxtLink to="/">
                    回首頁
                </NuxtLink>
            </UButton>
        </section>
    </div>
</template>

<script setup lang="ts">
definePageMeta({
    layout: "login"
})
const { signUp, login, loginWithGoogle, email, password, name, honeypot, formStartedAt } = useAuth()
//記錄表單開始填寫的時間，太快送出視為機器人
onMounted(() => {
    formStartedAt.value = Date.now()
})
</script>