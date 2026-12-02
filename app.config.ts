export default defineAppConfig({
  ui: {
    //在這裡改變NuxtUi的主色，值可用tailwind.config.ts中的顏色key值
    primary: 'main',
    //全站通知顯示在右上角、固定 Header 的下方（toast-below-header 見 assets/css/style.css）
    //設定會跟 Nuxt UI 預設值合併，bottom-auto 用來蓋掉預設的 bottom-0，否則通知區會撐滿整個畫面高度擋住點擊
    notifications: {
      wrapper: 'fixed flex flex-col justify-start z-[55]',
      position: 'toast-below-header bottom-auto end-0',
    },
  }
})

