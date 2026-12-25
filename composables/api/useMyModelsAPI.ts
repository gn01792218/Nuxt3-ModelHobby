import { type Model, type ModelSize, type PurchaseInfo, type ModelFinishInfo } from "~/types/model";
import { type CreateFinishInfoRequest, type UpdateFinishInfoRequest } from "~/types/finishInfo";
import { type CreatePurchaseInfoRequest, type UpdatePurchaseInfoRequest, type SplitPurchaseInfoRequest, type SplitPurchaseInfoResponse } from "@/types/purchaseInfo"
import useApiBase from "./useApiBase";

export default () => {
  const { fetchApiBase, useFetchApi } = useApiBase()
  const { user } = useUser()
  const { refreshModelOptions } = useModelOptions()
  //MyModel API
  //公開模型列表：只有前台會展示的模型與卡片用欄位（詳細資料用 usePublicModel）；server 為 false 時不在 SSR 抓，改在瀏覽器端載入（不擋頁面渲染）
  async function getAllModels(options: { server?: boolean } = {}) {
    return await useFetchApi(`/api/myModels`,"get", undefined, { key: 'all-models', ...options });
    // return models as Model[];
  }
  //展示頁：單一模型的公開詳細資料（完成描述等）；lazy 不擋換頁，SSR 仍會等資料抓完
  function usePublicModel(id: number) {
    return useFetchApi<Model>(`/api/myModels/public/${id}`, "get", undefined, { key: `public-model-${id}`, lazy: true, silentError: true });
  }
  //瀏覽器端重新抓公開版模型列表（不經 useFetch 快取），用於站長登出後把完整版換掉
  async function fetchPublicModels() {
    const models = await fetchApiBase(`/api/myModels`, "get");
    return models as Model[] | null;
  }
  //站長專用：完整模型列表（含進價等購買紀錄欄位）
  async function getOwnerModels() {
    const models = await fetchApiBase(`/api/myModels/admin`, "get");
    return models as Model[] | null;
  }
  async function getMyModels() {
    const models = await fetchApiBase(`/api/myModels/${user.value?.id}`,"get");
    return models as Model[];
  }
  async function getMyModel(id:number) {
    const model = await fetchApiBase(`/api/myModels/MyModel/${id}`,"get");
    return model as Model | null;
  }
  //模型與第一筆購買資訊一起建立，任一失敗都不會留下模型
  async function addMyModel(payload: Model, purchaseInfo: CreatePurchaseInfoRequest) {
    const model = await fetchApiBase("/api/myModels","post",{ ...payload, purchase_info: purchaseInfo });
    //失敗可能是品牌／比例／題材剛被改名或刪除，重新載入清單讓使用者選到最新的選項（表單內容保留）
    if (!model) refreshModelOptions()
    return model as Model | null;
  }
  async function updateMyModel(modelId:number ,payload: Model) {
    const model = await fetchApiBase(`/api/myModels/MyModel/${modelId}`,"put",payload);
    if (!model) refreshModelOptions()
    return model as Model | null;
  }
  async function updateMyModelUserId(modelId:number ,payload: {userId:string}) {
    const model = await fetchApiBase(`/api/myModels/${modelId}`,"put",payload);
    return model as Model | null;
  }
  async function deleteMyModel(modelId: number) {
    const model = await fetchApiBase(`/api/myModels/MyModel/${modelId}`, "delete");
    return model as Model | null;
  }
  //Model Size API
  async function getModelSize(modelId: number) {
    const modelSize = await fetchApiBase(`/api/myModels/ModelSize/${modelId}`,"get");
    return modelSize as ModelSize | null;
  }

  async function addMyModelsSize(modelId: number, payload: ModelSize) {
    const modelSize = await fetchApiBase(`/api/myModels/ModelSize/${modelId}`, "post",payload);
    return modelSize as ModelSize | null;
  }
  async function updateMyModelsSize(modelId: number, payload: ModelSize) {
    const modelSize = await fetchApiBase(`/api/myModels/ModelSize/${modelId}`,"put",payload);
    return modelSize as ModelSize | null;
  }
  //PurchaseInfo API
   async function getPurchaseInfos() {
    const purchaseInfos = await fetchApiBase(`/api/myModels/PurchaseInfo`, "get");
    return purchaseInfos as PurchaseInfo[];
  }
  async function getModelPurchaseInfos(modelId: number) {
    const purchaseInfos = await fetchApiBase(`/api/myModels/PurchaseInfo/${modelId}`, "get");
    return purchaseInfos as PurchaseInfo[];
  }
  async function addMyModelPurchaseInfo(modelId: number, payload: CreatePurchaseInfoRequest) {
    const purchaseInfo = await fetchApiBase(`/api/myModels/PurchaseInfo/${modelId}`, "post",payload);
    return purchaseInfo as PurchaseInfo | null;
  }
  async function updateMyModelPurchaseInfo(purchaseInfoId: number, payload: UpdatePurchaseInfoRequest) {
    const purchaseInfo = await fetchApiBase(`/api/myModels/PurchaseInfo/${purchaseInfoId}`, "put",payload);
    return purchaseInfo as PurchaseInfo | null;
  }
   async function deleteMyModelPurchaseInfo(purchaseInfoId: number) {
    const result = await fetchApiBase(`/api/myModels/PurchaseInfo/${purchaseInfoId}`, "delete");
    return result as { id: number } | null;
  }
  async function splitMyModelPurchaseInfo(purchaseInfoId: number, payload: SplitPurchaseInfoRequest) {
    const result = await fetchApiBase(`/api/myModels/PurchaseInfo/split/${purchaseInfoId}`, "post",payload);
    return result as SplitPurchaseInfoResponse | null;
  }
  //從購買紀錄設定對應的完成資訊（null 取消對應）；失敗回傳 null（錯誤訊息由 API 層 toast）
  async function linkPurchaseInfoFinishInfo(purchaseInfoId: number, finishInfoId: number | null) {
    const result = await fetchApiBase(`/api/myModels/PurchaseInfo/${purchaseInfoId}/finish-info`, "put", { finishInfoId });
    return result as { finishInfo: { id: number, gallery: string[] } | null } | null;
  }
   //ModelFinishInfo API
  async function getModelFinishInfo(modelId: number) {
    const finishInfo = await fetchApiBase(`/api/myModels/ModelFinishInfo/${modelId}`,"get");
    return finishInfo as ModelFinishInfo;
  }
  async function addMyModelFinishInfo(modelId: number, payload: Partial<CreateFinishInfoRequest>) {
    const finishInfo = await fetchApiBase(`/api/myModels/ModelFinishInfo/${modelId}`, "post",payload)  
    return finishInfo as ModelFinishInfo | null;
  }
  async function updateMyModelFinishInfo(modelId: number, payload: Partial<UpdateFinishInfoRequest>) {
    const finishInfo = await fetchApiBase(`/api/myModels/ModelFinishInfo/${modelId}`, "put",payload);
    return finishInfo as ModelFinishInfo | null;
  }
  async function deleteMyModelFinishInfo(finishInfoId: number) {
    const finishInfo = await fetchApiBase(`/api/myModels/ModelFinishInfo/${finishInfoId}`, "delete");
    return finishInfo as ModelFinishInfo | null;
  }
  return {
    //data
    //methods
    getAllModels,
    usePublicModel,
    getOwnerModels,
    fetchPublicModels,
    getMyModels,
    getMyModel,
    addMyModel,
    updateMyModel,
    deleteMyModel,
    getModelSize,
    addMyModelsSize,
    updateMyModelsSize,
    getPurchaseInfos,
    getModelPurchaseInfos,
    addMyModelPurchaseInfo,
    updateMyModelPurchaseInfo,
    updateMyModelUserId,
    deleteMyModelPurchaseInfo,
    splitMyModelPurchaseInfo,
    linkPurchaseInfoFinishInfo,
    getModelFinishInfo,
    addMyModelFinishInfo,
    updateMyModelFinishInfo,
    deleteMyModelFinishInfo
  };
};
