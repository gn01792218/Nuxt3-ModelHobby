import type { WatermarkSetting } from "~/types/watermark";
import type { StorageBucket } from "~/types/storage";
import useApiBase from "./useApiBase";

// owner：浮水印設定與取回 R2 圖片原檔（補加浮水印用）
export default () => {
  const { fetchApiBase } = useApiBase()

  async function getWatermarkSetting() {
    const setting = await fetchApiBase(`/api/watermark-setting`, "get")
    return setting as WatermarkSetting | null
  }
  async function updateWatermarkSetting(payload: WatermarkSetting) {
    const setting = await fetchApiBase(`/api/watermark-setting`, "put", payload)
    return setting as WatermarkSetting | null
  }
  //失敗時回傳 null（錯誤訊息已由 fetchApiBase 跳出）
  async function getR2ObjectBlob(bucket: StorageBucket, fileName: string) {
    const query = new URLSearchParams({ bucket, file: fileName })
    const blob = await fetchApiBase(`/api/S3/object?${query}`, "get", undefined, "blob")
    return blob as Blob | null
  }

  return {
    getWatermarkSetting,
    updateWatermarkSetting,
    getR2ObjectBlob,
  };
};
