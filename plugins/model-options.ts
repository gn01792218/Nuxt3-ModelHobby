import useApiBase from "~/composables/api/useApiBase"
import type { ModelOptionLists } from "~/utils/modelOption"

// 畫面產生前先載入品牌、比例、題材清單：篩選條件從網址還原時要用清單驗證，表單下拉選單也要用；
// SSR 載入的結果隨頁面輸出，瀏覽器端直接沿用不再請求；API 走公開快取，失敗時不擋頁面（只剩系統保留選項）
// parallel：後面的 plugin 不用等這支 API 回來就能先執行；Nuxt 仍會等所有 plugin 完成才開始渲染頁面，頁面拿到時清單已經到了
export default defineNuxtPlugin({
  name: 'model-options',
  parallel: true,
  async setup() {
    const { lists, setLists } = useModelOptions()
    if (lists.value) return
    const { useFetchApi } = useApiBase()
    const { data } = await useFetchApi<ModelOptionLists>('/api/model-options', 'get', undefined, { key: 'model-option-lists', silentError: true })
    if (data.value) setLists(data.value)
  },
})
