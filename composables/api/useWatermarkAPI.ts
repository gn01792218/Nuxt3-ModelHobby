import type { Watermark, WatermarkSetting } from "~/types/watermark";
import type { StorageBucket } from "~/types/storage";
import useApiBase from "./useApiBase";

export type WatermarkPayload = WatermarkSetting & { name: string }

// owner：浮水印（可存多組）與取回 R2 圖片原檔（補加浮水印用）；失敗時回傳 null（錯誤訊息已由 fetchApiBase 跳出）
export default () => {
  const { fetchApiBase } = useApiBase()

  async function getWatermarks() {
    return await fetchApiBase(`/api/watermarks`, "get") as Watermark[] | null
  }
  async function createWatermark(payload: WatermarkPayload) {
    return await fetchApiBase(`/api/watermarks`, "post", payload) as Watermark | null
  }
  async function updateWatermark(id: number, payload: WatermarkPayload) {
    return await fetchApiBase(`/api/watermarks/${id}`, "put", payload) as Watermark | null
  }
  async function deleteWatermark(id: number) {
    return await fetchApiBase(`/api/watermarks/${id}`, "delete") as { id: number } | null
  }
  //回傳更新後的完整清單
  async function setDefaultWatermark(id: number) {
    return await fetchApiBase(`/api/watermarks/${id}/default`, "put") as Watermark[] | null
  }
  async function getR2ObjectBlob(bucket: StorageBucket, fileName: string) {
    const query = new URLSearchParams({ bucket, file: fileName })
    const blob = await fetchApiBase(`/api/S3/object?${query}`, "get", undefined, "blob")
    return blob as Blob | null
  }

  return {
    getWatermarks,
    createWatermark,
    updateWatermark,
    deleteWatermark,
    setDefaultWatermark,
    getR2ObjectBlob,
  };
};
