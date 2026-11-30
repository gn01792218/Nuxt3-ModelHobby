import useFetchMyModels from "~/composables/api/useMyModelsAPI";
import { useMyModelStore } from '../store/useMyModelStore'
import type { Model } from "~/types/model";

// store 的全部模型清單：一律先載公開版（SSR，購買紀錄沒有進價等欄位）；
// 站長登入時在瀏覽器端改載完整版，後台畫面（我的模型、上架管理、毛利）才拿得到進價
export default () => {
  const { getAllModels, getOwnerModels } = useFetchMyModels();
  const { setAllModelList } = useMyModelStore();
  const { isOwner } = useOwner()

  async function loadOwnerModels() {
    const models = await getOwnerModels()
    if (models) setAllModelList(models)
  }

  async function fetchALlModels() {
    //站長在瀏覽器端直接載完整版（新增模型後重新拉取也走這裡）
    if (import.meta.client && isOwner.value) return await loadOwnerModels()
    const {data} = await getAllModels();
    setAllModelList(data.value as Model[]);
  }

  return {
    //data
    //methods
    fetchALlModels,
    loadOwnerModels,
  };
};
