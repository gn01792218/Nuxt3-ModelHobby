import { useMyModelStore } from "~/store/useMyModelStore"
import type { Model } from "~/types/model";
import { isShowcaseReady } from "~/utils/modelShowcase"
import { getModelAdminPath } from "~/utils/modelRoute"

export default () => {
  const { setOpenSearchPanel, setAllModelList, setLoadingState } = useMyModelStore()
  const { allfinishedModels, allModelList } = storeToRefs(useMyModelStore())
  const modelId = Number(useRoute().params.modelId)

  const currentModel = computed(()=>{
    return allModelList.value.find((m:Model) => m.id === modelId)
  })

  // 前台展示用的模型：排除沒有完成圖片、沒有完成時間的模型，避免卡牌顯示不完整
  const showcaseReadyModels = computed(() => allfinishedModels.value.filter(isShowcaseReady))

  //導航
  function navergateToMyModelDetial(id:number) {
    navigateTo(getModelAdminPath(id))
  }
  function navergateToGallery(id:number) {
    setOpenSearchPanel(false)
    navigateTo(`/Gallery/${id}`)
  }

  return {
    //data
    modelId,
    currentModel,
    allModelList,
    allfinishedModels,
    showcaseReadyModels,
    //methods
    navergateToMyModelDetial,
    navergateToGallery,
    setAllModelList,
    setLoadingState
  };
};