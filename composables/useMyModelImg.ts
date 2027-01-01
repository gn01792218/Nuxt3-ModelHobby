import { StorageBucket } from '~/types/storage'
import { toStoredImagePublicUrl } from '~/utils/imagePublicUrl'

// 模型圖片的公開網址：R2 與舊版 Supabase 的路徑都能轉換（規則在 utils/imagePublicUrl.ts）；上傳表單的圖片清單用 useWatermarkImageList
// 幾乎每張卡片都會用到，不要在這裡呼叫 useS3／useSupabase 等上傳相關 composable，避免把上傳與壓縮程式帶進全站主程式
export default () => {
  const supabaseBaseUrl = useRuntimeConfig().public.supabase.url

  //獲取圖片公開網址
  function getModelMainImagePublicUrl(imgDbPaath: string) {
    return toStoredImagePublicUrl(StorageBucket.images, imgDbPaath, supabaseBaseUrl)
  }
  function getModelFinishImagePublicUrl(imgDbPaath: string) {
    return toStoredImagePublicUrl(StorageBucket.model_finish_info_images, imgDbPaath, supabaseBaseUrl)
  }
  return {
    //methods
    getModelMainImagePublicUrl,
    getModelFinishImagePublicUrl
  };
};
