import imageCompression, { type Options } from "browser-image-compression";

// 上傳前壓縮圖片：預設最大 1MB、長邊 1920px；options 可覆寫（例如浮水印 Logo 要轉成 webp 保留透明底）
export default () => {
  async function compressImg(imgFile: File, options?: Options) {
    try {
      return await imageCompression(imgFile, {
        maxSizeMB: 1,
        initialQuality: 1, //品質參數
        maxWidthOrHeight: 1920,
        useWebWorker: true,
        ...options,
      });
    } catch (error) {
      console.log(error);
      return null
    }
  }

  return {
    //data
    //methods
    compressImg,
  };
};
