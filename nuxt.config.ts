// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  css: ["~/assets/css/style.css"],
  supabase: {
    redirect: false, //true的話就會設置路由守衛，自動把尚未登入者導到login
  },
  runtimeConfig: {
    //只有這個帳號能新增/修改/刪除模型；只放 server 端，不能移到 public（會出現在每個頁面的原始碼）
    ownerEmail: process.env.OWNER_EMAIL,
  },
  routeRules: {
    //基本安全標頭：禁止被其他網站用 iframe 嵌入（防點擊劫持）、禁止瀏覽器猜測檔案類型、限制 Referer 與裝置權限
    "/**": {
      headers: {
        "X-Frame-Options": "SAMEORIGIN",
        "Content-Security-Policy": "frame-ancestors 'self'",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "strict-origin-when-cross-origin",
        "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
      },
    },
  },
  devtools: { enabled: true },
  modules: [
    "@nuxt/ui",
    "nuxt-swiper",
    "@pinia/nuxt",
    "@nuxtjs/supabase",
    "@samk-dev/nuxt-vcalendar",
    "nuxt-time",
    "@nuxt/image",
  ],
  image: {
    provider: process.env.NUXT_IMAGE_PROVIDER, //部署在netlify中，需要透過他來轉換圖片
    dir: "assets/images", //設置靜態圖片資源的資料夾；使用時直接src="/cat.png"即可
    quality: 90, // 设置預設压缩质量为 ?%
    domains: [process.env.SUPABASE_URL || ""], //外部網址的圖片，都需要設置這個
    defaults:{
      loading:'lazy' //全部圖片都懶加載
    }
  },
});
