import { type Model, ModelStatus, SearchModelType } from "../types/model";
import { hasFinishedGallery } from "../utils/modelShowcase";
import { filterModelsByStatus, sumStatusAmount, sumTotalAmount, isAllInStatus } from "../utils/modelStatus";

// 使用composition API模式定义store
export const useMyModelStore = defineStore("MyMOdelsStore", () => {
  const { isThisMoth, formateDateYYYYMM } = useDate();
  const { toTWD } = useExchange();
  const { user } = useUser()

  // 初始状态
  const initState = {
    allModelList: [],
    loading: false,
    currentModeStatusTab: 1,
    openSearchPanel: false,
    openRouteGuardPanel: false,
    openImgPanel: false,
    searchResult: [],
    searchShowProfit: false,
    targetDate: formateDateYYYYMM(new Date(), "-"),
    searchModelType: SearchModelType.Gallery,
  };

  //state
  const allModelList = ref<Model[]>(initState.allModelList);
  const loading = ref<boolean>(initState.loading);
  const currentModeStatusTab = ref<number>(initState.currentModeStatusTab);
  const openSearchPanel = ref(initState.openSearchPanel);
  const openRouteGuardPanel = ref(initState.openRouteGuardPanel);
  const openImgPanel = ref(initState.openImgPanel);
  const searchResult = ref<Model[]>(initState.searchResult);
  const searchShowProfit = ref<boolean>(initState.searchShowProfit);
  const targetDate = ref<Date | string>(initState.targetDate);
  const searchModelType = ref<SearchModelType>(initState.searchModelType);

  //gatters
  const myModelList = computed(() =>
    allModelList.value.filter((model) => model.userId === user.value?.id)
  )
  //狀態記在每筆購買資訊上，模型只要該狀態有件數就會出現在對應分類
  const unStockInModels = computed(() => filterModelsByStatus(myModelList.value, ModelStatus.未入庫));
  const unFinishedModels = computed(() => filterModelsByStatus(myModelList.value, ModelStatus.未組裝));
  const finishedModels = computed(() => filterModelsByStatus(myModelList.value, ModelStatus.已組裝));
  const selledModels = computed(() => filterModelsByStatus(myModelList.value, ModelStatus.已賣出));
  //各狀態件數（購買資訊數量加總）
  const myModelCount = computed(() => sumTotalAmount(myModelList.value));
  const unStockInCount = computed(() => sumStatusAmount(myModelList.value, ModelStatus.未入庫));
  const unFinishedCount = computed(() => sumStatusAmount(myModelList.value, ModelStatus.未組裝));
  const finishedCount = computed(() => sumStatusAmount(myModelList.value, ModelStatus.已組裝));
  const selledCount = computed(() => sumStatusAmount(myModelList.value, ModelStatus.已賣出));
  //展示用：只看有沒有完成照，不看狀態
  const allfinishedModels = computed(() => allModelList.value.filter(hasFinishedGallery));
  const myFavoriteModels = computed(() =>
    allModelList.value.filter((model) =>
      model.favorites?.some((favorite) => favorite.userId === user.value?.id)
    )
  );
  const favoritedFinishedModels = computed(() =>
    [...allfinishedModels.value]
      .filter(hasFinishedGallery)
      .filter((model) => (model.favorites?.length ?? 0) > 0)
      .sort((a, b) => (b.favorites?.length ?? 0) - (a.favorites?.length ?? 0))
  );
  const mostFavoritedModels = computed(() => favoritedFinishedModels.value.slice(0, 10));
  const latestFinishedModels = computed(() =>
    [...allfinishedModels.value]
      .filter(hasFinishedGallery)
      .sort((a, b) => new Date(b.finish_infos[0].finished_date ?? 0).getTime() - new Date(a.finish_infos[0].finished_date ?? 0).getTime())
      .slice(0, 10)
  );
  const thisMonthFinishedModels = computed(() => {
    return myModelList.value?.filter(model=> !isAllInStatus(model, ModelStatus.完成品)).filter((model) =>
      model.finish_infos.some((info) =>
        isThisMoth(info.finished_date!, targetDate.value)
      )
    );
  });
  const thisMonthFinishedCount = computed(() => {
    let count = 0;
    thisMonthFinishedModels.value?.forEach((model) => {
      model.finish_infos.forEach((info) => {
        if (isThisMoth(info.finished_date!, targetDate.value)) count++;
      });
    });
    return count;
  });
  const thisMonthPurchaseModels = computed(() =>
    myModelList.value?.filter((model) =>
      model.purchase_infos?.some((info) =>
        isThisMoth(info.purchase_date!, targetDate.value)
      )
    )
  );
  const thisMonthPurchaseModelsCount = computed(() => {
    let count = 0;
    thisMonthPurchaseModels.value?.forEach((model) =>
      model.purchase_infos?.forEach((info) => {
        if (isThisMoth(info.purchase_date!, targetDate.value))
          count += info.amount;
      })
    );
    return count;
  });
  const thisMonthPurchaseCoast = computed(() => {
    let coast = 0;
    thisMonthPurchaseModels.value?.forEach((model) =>
      model.purchase_infos?.forEach((info) => {
        if (isThisMoth(info.purchase_date!, targetDate.value))
          coast += toTWD(info.currency, info.price, info.amount, info.exchangeRate);
      })
    );
    return coast;
  });
  //actions
  function setAllModelList(payload: Model[]) {
    allModelList.value = payload;
  }
  function setSearchModelType(payload: SearchModelType) {
    searchModelType.value = payload;
  }
  function addModel(payload: Model) {
    myModelList.value.push(payload);
  }
  function updateMyModelData(payload: Model) {
    const modelIndex = allModelList.value.findIndex(
      (model) => model.id === payload.id
    );
    if (modelIndex < 0) return;
    //後端更新模型的API不會回傳favorites，用merge保留既有的收藏資料，避免編輯後畫面上的收藏狀態被清空
    allModelList.value[modelIndex] = { ...allModelList.value[modelIndex], ...payload };
  }
  //showProfit：搜尋彈窗的卡片是否顯示毛利，每次設定搜尋結果都會一併重設
  function setSearchResult(payload: Model[], showProfit = false) {
    searchResult.value = payload;
    searchShowProfit.value = showProfit;
  }
  function setLoadingState(payload: boolean) {
    loading.value = payload;
  }
  function setCurrentModelStatusTab(payload: number) {
    currentModeStatusTab.value = payload;
  }
  function setOpenSearchPanel(payload: boolean) {
    openSearchPanel.value = payload;
  }
  function setOpenRouteGuardPanel(payload: boolean) {
    openRouteGuardPanel.value = payload;
  }
  function setOpenImgPanel(payload: boolean) {
    openImgPanel.value = payload;
  }
  function setTargetDate(payload: Date | string) {
    targetDate.value = payload;
  }
  function updateModelFavorites(modelId: number, favorites: { userId: string }[]) {
    const index = allModelList.value.findIndex((model) => model.id === modelId);
    if (index < 0) return;
    allModelList.value[index].favorites = favorites;
  }

  return {
    //data
    allModelList,
    myModelList,
    loading,
    unStockInModels,
    unFinishedModels,
    finishedModels,
    selledModels,
    myModelCount,
    unStockInCount,
    unFinishedCount,
    finishedCount,
    selledCount,
    allfinishedModels,
    myFavoriteModels,
    favoritedFinishedModels,
    mostFavoritedModels,
    latestFinishedModels,
    thisMonthFinishedModels,
    thisMonthFinishedCount,
    thisMonthPurchaseModels,
    thisMonthPurchaseModelsCount,
    thisMonthPurchaseCoast,
    currentModeStatusTab,
    openSearchPanel,
    openRouteGuardPanel,
    openImgPanel,
    searchResult,
    searchShowProfit,
    searchModelType,
    targetDate,
    //methods
    setAllModelList,
    addModel,
    updateMyModelData,
    setLoadingState,
    setCurrentModelStatusTab,
    setOpenSearchPanel,
    setOpenRouteGuardPanel,
    setOpenImgPanel,
    setSearchResult,
    setTargetDate,
    setSearchModelType,
    updateModelFavorites
  };
});
