import type { Options } from "browser-image-compression";

// 上傳前壓縮圖片：預設最大 1MB、長邊 1920px；options 可覆寫（例如浮水印 Logo 要轉成 webp 保留透明底）
// 壓縮套件很大，真正壓縮時才動態載入，不要改回頂層 import（會被帶進全站主程式）
export default () => {
  async function compressImg(imgFile: File, options?: Options) {
    try {
      const { default: imageCompression } = await import("browser-image-compression");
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
