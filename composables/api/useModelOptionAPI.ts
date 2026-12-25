import type { ModelOptionAdminData, ModelOptionKind, ModelOptionLists } from "~/utils/modelOption";
import useApiBase from "./useApiBase";

// 模型選項（品牌、比例、題材）：讀清單公開，其餘限 owner；寫入都回傳更新後的後台清單，失敗時回傳 null（錯誤訊息已由 fetchApiBase 跳出）
export default () => {
  const { fetchApiBase } = useApiBase()

  //silent：失敗時不跳錯誤通知（背景重新載入用）
  async function getModelOptionLists(silent = false) {
    return await fetchApiBase(`/api/model-options`, "get", undefined, undefined, { silentError: silent }) as ModelOptionLists | null
  }
  async function getModelOptionAdminData() {
    return await fetchApiBase(`/api/model-options/admin`, "get") as ModelOptionAdminData | null
  }
  async function createModelOption(kind: ModelOptionKind, name: string) {
    return await fetchApiBase(`/api/model-options`, "post", { kind, name }) as ModelOptionAdminData | null
  }
  async function renameModelOption(id: number, name: string) {
    return await fetchApiBase(`/api/model-options/${id}`, "put", { name }) as ModelOptionAdminData | null
  }
  async function deleteModelOption(id: number) {
    return await fetchApiBase(`/api/model-options/${id}`, "delete") as ModelOptionAdminData | null
  }
  async function reorderModelOptions(kind: ModelOptionKind, ids: number[]) {
    return await fetchApiBase(`/api/model-options/order`, "put", { kind, ids }) as ModelOptionAdminData | null
  }

  return {
    getModelOptionLists,
    getModelOptionAdminData,
    createModelOption,
    renameModelOption,
    deleteModelOption,
    reorderModelOptions,
  };
};
