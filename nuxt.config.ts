// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  //部署到 Netlify 時使用 Functions 2.0（netlify preset）：Netlify Blobs（公開資料快取）在這個執行環境才會自動設定好，舊的 Lambda 模式（netlify-legacy）連不到
  compatibilityDate: "2025-07-15",
  css:["~/assets/css/style.css"],
  supabase: {
    redirect: false, //true的話就會設置路由守衛，自動把尚未登入者導到login
  },
  runtimeConfig: {
    //只有這個帳號能新增/修改/刪除模型；只放 server 端，不能移到 public（會出現在每個頁面的原始碼）
    ownerEmail: process.env.OWNER_EMAIL,
    //訂單通知信用 Gmail SMTP 寄送（應用程式密碼）；只放 server 端，沒設定時不寄信、訂單照常運作
    gmailUser: process.env.GMAIL_USER,
    gmailAppPassword: process.env.GMAIL_APP_PASSWORD,
    public: {
      //網站正式網址：canonical、Open Graph、sitemap 產生絕對網址用（公開資訊）
      siteUrl: process.env.NUXT_PUBLIC_SITE_URL || "https://hobby-time.netlify.app",
    },
  },
  routeRules: {
    //基本安全標頭：禁止被其他網站用 iframe 嵌入（防點擊劫持）、站內 iframe 只允許本站與 YouTube 隱私強化網域、禁止瀏覽器猜測檔案類型、限制 Referer 與裝置權限
    "/**": {
      headers: {
        "X-Frame-Options": "SAMEORIGIN",
        "Content-Security-Policy": "frame-ancestors 'self'; frame-src 'self' https://www.youtube-nocookie.com",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "strict-origin-when-cross-origin",
        "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
      },
    },
    //取貨與運費設定在賣場管理的「賣場設定」選單，舊的獨立頁網址（書籤）導回賣場管理
    "/User/MyModel/ShippingFees": { redirect: "/User/MyModel/Shop" },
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
  ui: {
    //自訂色階要當 Nuxt UI 的 color 用、且顏色由函式回傳（例如狀態標籤）時，要列在這裡才會產生對應 class
    safelistColors: ["primary", "ochre"],
  },
  image: {
    provider: process.env.NUXT_IMAGE_PROVIDER, //部署在netlify中，需要透過他來轉換圖片
    quality: 90, // 设置預設压缩质量为 ?%
    domains: [process.env.SUPABASE_URL || ""], //外部網址的圖片，都需要設置這個
    defaults:{
      loading:'lazy' //全部圖片都懶加載
    }
  },
  app: {
    head: {
      htmlAttrs: { lang: "zh-Hant" },
    },
  },
  nitro: {
    //公開資料快取（server/utils/publicCache.ts）：正式站存 Netlify Blobs，綁定部署（新部署自動清空，避免舊格式資料），強一致讀取讓寫入後立即清除生效
    storage: {
      "public-cache": { driver: "netlify-blobs", deployScoped: true, consistency: "strong" },
    },
    devStorage: {
      "public-cache": { driver: "memory" },
    },
  },
});
