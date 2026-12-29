import { useMyModelStore } from "~/store/useMyModelStore";
import { useAuthStore } from "~/store/useAuthStore";

export default () => {
  const supabase = useSupabaseClient();
  const email = ref("");
  const password = ref("");
  const name = ref("");
  //註冊防機器人：隱藏欄位（蜂蜜罐）與表單開始填寫時間，由註冊頁綁定/設定
  const honeypot = ref("");
  const formStartedAt = ref<number | null>(null);
  const { sendToast } = useMyToast();
  const { setLogin } = useAuthStore();
  const route = useRoute();

  async function signUp() {
    //疑似機器人時假裝成功、不送出，避免機器人從錯誤訊息得知被擋
    if (isLikelyBot({ honeypot: honeypot.value, startedAt: formStartedAt.value, now: Date.now() })) {
      sendToast({ title: "註冊成功", icon: "i-heroicons-information-circle", color: "green", description: `註冊成功，請先到您的信箱進行驗證!並再次登入` });
      return navigateTo(getLoginRoute(route.query.redirect));
    }
    const { error } = await supabase.auth.signUp({
      email: email.value,
      password: password.value,
      options: {
        //往supabase的user table添加metadata, 之後就可以從user裡面拿到這個資料唷!
        data: {
          display_name: name.value,
        },
      },
    });
    if (error) return showAuthError(error);
    sendToast({
      title: "註冊成功",
      icon: "i-heroicons-information-circle",
      color: "green",
      description: `註冊成功，請先到您的信箱進行驗證!並再次登入`,
    });
    navigateTo(getLoginRoute(route.query.redirect));
  }
  //登入/註冊失敗：錯誤轉成中文說明顯示在提示，不用原生 alert、不顯示英文原文
  function showAuthError(error: Parameters<typeof getAuthErrorMessage>[0]) {
    console.error(error);
    sendToast({ title: getAuthErrorMessage(error), icon: "i-heroicons-exclamation-circle", color: "red" });
  }
  //登入後跳回的路徑取自網址的 redirect，只接受站內相對路徑（getSafeRedirectPath 過濾）
  function getRedirectPath() {
    return getSafeRedirectPath(route.query.redirect);
  }
  async function login() {
    const redirectPath = getRedirectPath();
    const { error } = await supabase.auth.signInWithPassword({
      email: email.value,
      password: password.value,
    });
    if (error) return showAuthError(error);
    setUserLoginStatus(true)
    navigateTo(redirectPath);
  }
  async function loginWithGoogle() {
    //redirectTo 需在 Supabase「Redirect URLs」允許清單內，不在清單時 Supabase 會退回 Site URL
    //登入後要跳回的頁面先經過登入頁換到登入狀態（getOAuthCallbackPath）
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}${getOAuthCallbackPath(route.query.redirect)}` },
    });
    if (error) return showAuthError(error);
    setUserLoginStatus(true);
  }
  //忘記密碼：寄重設密碼信，信中連結回到設定新密碼頁（RESET_PASSWORD_PATH，需在 Supabase「Redirect URLs」允許清單內）
  //Supabase 不論 Email 有沒有註冊都回成功，不透露帳號是否存在；回傳是否寄出（失敗時已顯示原因）
  async function sendPasswordResetEmail(): Promise<boolean> {
    const { error } = await supabase.auth.resetPasswordForEmail(email.value.trim(), {
      redirectTo: `${window.location.origin}${RESET_PASSWORD_PATH}`,
    });
    if (error) {
      showAuthError(error);
      return false;
    }
    return true;
  }
  //設定新密碼：只在重設密碼信的連結換到登入狀態後呼叫；回傳是否成功（失敗時已顯示原因）
  async function updatePassword(newPassword: string): Promise<boolean> {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      showAuthError(error);
      return false;
    }
    setUserLoginStatus(true);
    return true;
  }
  //公開頁面登出後留在原頁；站長/會員限定頁面（isRestrictedPath）回首頁，避免已登出的瀏覽器繼續顯示限定內容
  async function logout() {
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.log(error);
      return sendToast({ title: "登出失敗，請稍後再試", icon: "i-heroicons-exclamation-circle", color: "red" });
    }
    setUserLoginStatus(false);
    sendToast({ title: "已登出", icon: "i-heroicons-arrow-left-on-rectangle", color: "green" });
    if (isRestrictedPath(route.path)) navigateTo("/");
  }
  //暫時沒有什麼特別鳥用的設置，但留著，以便之後要在程式中判斷使用者登入狀況時候可以使用
  function setUserLoginStatus(status: boolean) {
    setLogin(status);
  }

  return {
    //data
    name,
    email,
    password,
    honeypot,
    formStartedAt,
    //methods
    signUp,
    login,
    loginWithGoogle,
    logout,
    sendPasswordResetEmail,
    updatePassword,
  };
};
