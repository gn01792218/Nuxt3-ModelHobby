import useS3API from "./api/useS3API";
import { type DeleteS3ImageRequest } from "@/types/S3";
import { type ModelFinishInfo } from "@/types/finishInfo"
import { StorageBucket } from "@/types/storage"
import { toR2ImagePublicUrl, toR2ObjectPublicUrl } from "~/utils/imagePublicUrl"
interface UploadImageToS3Option {
  bucketName: string;
  fileNameTitle: string;
  modelId: number;
}

export default () => {
  const { uploadImageToS3, deleteImageToS3 } = useS3API()

  async function uploadMultipleImagesToS3(
    imgs: File[],
    option: UploadImageToS3Option
  ): Promise<string[]> {
    const { bucketName, fileNameTitle, modelId } = option
    if (!imgs?.length) return [];

    const paths: string[] = [];
    for (let i = 0; i < imgs.length; i++) {
      const fileName = `${fileNameTitle}_modelId_${modelId}_${crypto.randomUUID()}`;
      const file = new File([imgs[i]], fileName, { type: imgs[i].type });
      const formData = new FormData();
      formData.append("file", file);
      formData.append("bucketName", bucketName);
      const imgRes = await uploadImageToS3(formData); // 等待一個完成再下一個，因為cloudfare不能一次處理太多併發!
//       // 👉 打印檔案大小（MB）
//       alert(`原始 imgs[i] 大小: ${(imgs[i].size / 1024 / 1024).toFixed(2)} MB`);
//       alert(
//         `第 ${i + 1} 張圖片上傳前大小: ${(file.size / 1024 / 1024).toFixed(2)} MB`
//       );
//       alert(
//         `即將上傳的檔案：
// 名稱：${file.name}
// 類型：${file.type}
// 大小：${(file.size / 1024 / 1024).toFixed(2)} MB`
//       );
      paths.push(imgRes);
    }
    return paths;
  }
  async function removeImageFromS3Storage(payload: DeleteS3ImageRequest) {
    return await deleteImageToS3(payload);
  }
  async function processRemoveFinishInfoImgs(process_imgs: string[], gallery: string[], descriptionImgFileNames: string[] = []) {
    for (const url of process_imgs) {
      await removeImageFromS3Storage({ bucketName: StorageBucket.model_finish_info_images, url });
    }
    for (const url of gallery) {
      await removeImageFromS3Storage({ bucketName: StorageBucket.model_finish_info_images, url });
    }
    for (const fileName of descriptionImgFileNames) {
      await removeImageFromS3Storage({ bucketName: StorageBucket.model_finish_info_images, url: fileName });
    }
  }
  //公開網址的規則在 utils/imagePublicUrl.ts
  function getR2ObjectPublicUrl(bucket: StorageBucket, key: string) {
    return toR2ObjectPublicUrl(bucket, key)
  }
  function getModelImagePublicUrl(imgDbPaath: string) {
    return toR2ImagePublicUrl(StorageBucket.images, imgDbPaath)
  }
  function getFinishImagePublicUrl(imgDbPaath: string) {
    return toR2ImagePublicUrl(StorageBucket.model_finish_info_images, imgDbPaath)
  }


  return {
    //data
    //methods
    uploadMultipleImagesToS3,
    removeImageFromS3Storage,
    processRemoveFinishInfoImgs,
    getModelImagePublicUrl,
    getFinishImagePublicUrl,
    getR2ObjectPublicUrl
  };
};
