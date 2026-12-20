// 模型圖片的公開網址：R2 與舊版 Supabase 的路徑都能轉換；上傳表單的圖片清單用 useWatermarkImageList
export default () => {
  const {
    getModelImagePublicUrl: getS3ModelMainImagePublicUrl,
    getFinishImagePublicUrl: getS3ModelFinishImagePublicUrl } = useS3()
  const {
    getModelImagePublicUrl: getSupabaseModelMainImagePublicUrl,
    getFinishImagePublicUrl: getSupabaseModelFinishImagePublicUrl } = useSupabase()

  //獲取圖片公開網址
  function getModelMainImagePublicUrl(imgDbPaath: string) {
    if(!imgDbPaath) return ''
    if (imgDbPaath.includes('cloudflare')) return getS3ModelMainImagePublicUrl(imgDbPaath)
    return getSupabaseModelMainImagePublicUrl(imgDbPaath)
  }
  function getModelFinishImagePublicUrl(imgDbPaath: string) {
    if(!imgDbPaath) return ''
    if (imgDbPaath.includes('cloudflare')) return getS3ModelFinishImagePublicUrl(imgDbPaath)
    return getSupabaseModelFinishImagePublicUrl(imgDbPaath)
  }
  return {
    //methods
    getModelMainImagePublicUrl,
    getModelFinishImagePublicUrl
  };
};
