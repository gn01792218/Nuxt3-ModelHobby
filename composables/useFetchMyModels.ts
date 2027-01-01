import useFetchMyModels from "~/composables/api/useMyModelsAPI";
import { useMyModelStore } from '../store/useMyModelStore'
import type { Model } from "~/types/model";

// 瀏覽器端補抓公開版清單的進行中請求：同時有好幾個元件要清單時共用同一個請求
let publicModelsRequest: Promise<void> | null = null

// store 的全部模型清單：公開版只在需要的頁面 SSR 載入（utils/modelListRoute.ts），其他頁面在瀏覽器端需要時才抓（ensureModelList）；
// 站長登入時在瀏覽器端改載完整版，後台畫面（我的模型、賣場管理、毛利）才拿得到進價
export default () => {
  const { getAllModels, getOwnerModels, fetchPublicModels } = useFetchMyModels();
  const { setAllModelList } = useMyModelStore();
  const { isOwner } = useOwner()
  //站長完整版是否已載入：後台頁面（例如模型詳細頁）SSR 只有公開版清單，不在公開清單的模型要等完整版載入後才找得到
  const ownerModelsLoaded = useState<boolean>('owner-models-loaded', () => false)
  //完整版載入失敗：後台頁面改顯示重試按鈕，不要一直停在載入中
  const ownerModelsFailed = useState<boolean>('owner-models-failed', () => false)
  //清單（公開版或完整版）是否已載入：沒在 SSR 載入的頁面，畫面可以先顯示載入中，不要顯示「沒有資料」
  const modelListLoaded = useState<boolean>('model-list-loaded', () => false)

  //每次載入（完整版或公開版）都換一個編號：回應回來時已有更新的載入、或已不是站長，就丟掉結果，避免登出後才回來的完整版把進價寫回瀏覽器
  const loadGeneration = useState<number>('model-list-load-generation', () => 0)

  function applyModels(models: Model[]) {
    setAllModelList(models)
    modelListLoaded.value = true
  }

  async function loadOwnerModels() {
    const generation = ++loadGeneration.value
    ownerModelsFailed.value = false
    const models = await getOwnerModels()
    if (generation !== loadGeneration.value || !isOwner.value) return
    if (!models) {
      ownerModelsFailed.value = true
      return
    }
    applyModels(models)
    ownerModelsLoaded.value = true
  }

  //站長身分消失（登出、換帳號）時改回公開版，不讓進價等欄位留在瀏覽器：先清空完整版再抓公開版，抓取失敗就維持空清單
  async function loadPublicModels() {
    const generation = ++loadGeneration.value
    setAllModelList([])
    modelListLoaded.value = false
    ownerModelsLoaded.value = false
    ownerModelsFailed.value = false
    const models = await fetchPublicModels()
    if (generation !== loadGeneration.value) return
    applyModels(models ?? [])
  }

  //SSR 載入公開版（需要清單的頁面才呼叫，見 utils/modelListRoute.ts）；瀏覽器端已是站長時直接載完整版（新增模型後重新拉取也走這裡）
  async function fetchALlModels() {
    if (import.meta.client && isOwner.value) return await loadOwnerModels()
    const {data} = await getAllModels();
    if (data.value) return applyModels(data.value as Model[]);
    const stop = watch(data, (models) => {
      if (!models) return
      applyModels(models as Model[])
      stop()
    })
  }

  //瀏覽器端需要清單時呼叫（沒在 SSR 載入清單的頁面）：已載入或正在載入就不重抓；站長的完整版由 app.vue 負責載入
  async function ensureModelList() {
    if (!import.meta.client || modelListLoaded.value || isOwner.value) return
    if (!publicModelsRequest) {
      const generation = loadGeneration.value
      publicModelsRequest = fetchPublicModels().then((models) => {
        //期間換成站長或已有其他載入，就不要蓋掉
        if (!models || generation !== loadGeneration.value || isOwner.value || modelListLoaded.value) return
        applyModels(models)
      }).finally(() => { publicModelsRequest = null })
    }
    await publicModelsRequest
  }

  return {
    //data
    ownerModelsLoaded: readonly(ownerModelsLoaded),
    ownerModelsFailed: readonly(ownerModelsFailed),
    modelListLoaded: readonly(modelListLoaded),
    //methods
    fetchALlModels,
    loadOwnerModels,
    loadPublicModels,
    ensureModelList,
  };
};
