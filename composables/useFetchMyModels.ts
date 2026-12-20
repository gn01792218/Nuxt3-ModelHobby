import useFetchMyModels from "~/composables/api/useMyModelsAPI";
import { useMyModelStore } from '../store/useMyModelStore'
import type { Model } from "~/types/model";

// store 的全部模型清單：一律先載公開版（SSR，購買紀錄沒有進價等欄位）；
// 站長登入時在瀏覽器端改載完整版，後台畫面（我的模型、上架管理、毛利）才拿得到進價
export default () => {
  const { getAllModels, getOwnerModels, fetchPublicModels } = useFetchMyModels();
  const { setAllModelList } = useMyModelStore();
  const { isOwner } = useOwner()
  //站長完整版是否已載入：後台頁面（例如模型詳細頁）SSR 只有公開版清單，不在公開清單的模型要等完整版載入後才找得到
  const ownerModelsLoaded = useState<boolean>('owner-models-loaded', () => false)
  //完整版載入失敗：後台頁面改顯示重試按鈕，不要一直停在載入中
  const ownerModelsFailed = useState<boolean>('owner-models-failed', () => false)

  async function loadOwnerModels() {
    ownerModelsFailed.value = false
    const models = await getOwnerModels()
    if (!models) {
      ownerModelsFailed.value = true
      return
    }
    setAllModelList(models)
    ownerModelsLoaded.value = true
  }

  //站長身分消失（登出、換帳號）時改回公開版，不讓進價等欄位留在瀏覽器；抓取失敗就清空清單，寧可暫時沒資料也不保留完整版
  async function loadPublicModels() {
    const models = await fetchPublicModels()
    setAllModelList(models ?? [])
    ownerModelsLoaded.value = false
    ownerModelsFailed.value = false
  }

  //server 為 false 時不在 SSR 抓（用於不需要模型列表才能渲染的頁面，例如商店），資料在瀏覽器端載入後才寫進 store
  async function fetchALlModels(options: { server?: boolean } = {}) {
    //站長在瀏覽器端直接載完整版（新增模型後重新拉取也走這裡）
    if (import.meta.client && isOwner.value) return await loadOwnerModels()
    const {data} = await getAllModels(options);
    if (data.value) return setAllModelList(data.value as Model[]);
    const stop = watch(data, (models) => {
      if (!models) return
      setAllModelList(models as Model[])
      stop()
    })
  }

  return {
    //data
    ownerModelsLoaded: readonly(ownerModelsLoaded),
    ownerModelsFailed: readonly(ownerModelsFailed),
    //methods
    fetchALlModels,
    loadOwnerModels,
    loadPublicModels,
  };
};
