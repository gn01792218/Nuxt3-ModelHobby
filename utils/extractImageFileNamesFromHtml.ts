// 富文本編輯器插圖上傳時的檔名前綴（R2 檔名會保留），用來分辨「描述自己上傳的圖」與貼上的完成照等其他圖片
export const DESCRIPTION_IMG_FILE_PREFIX = 'model_description_img'

// 從富文本描述(HTML)裡取出所有 <img src="..."> 對應的檔名，用於清理 R2 上的孤兒圖片
export function extractImageFileNamesFromHtml(html: string | null | undefined): string[] {
  if (!html) return []
  const matches = html.matchAll(/<img[^>]+src="([^"]+)"/g)
  return Array.from(matches, ([, src]) => src.split("/").pop()).filter((fileName): fileName is string => !!fileName)
}

// 只取描述編輯器自己上傳的圖片檔名；刪除描述圖片時用這個，避免把貼進描述的完成照等共用圖片一起刪掉
export function extractUploadedDescriptionImageFileNames(html: string | null | undefined): string[] {
  return extractImageFileNamesFromHtml(html).filter(fileName => fileName.startsWith(`${DESCRIPTION_IMG_FILE_PREFIX}_`))
}

// 候選圖片（這次上傳的、原描述中編輯器上傳的）裡，沒被最終保留描述引用的就是要從 R2 刪掉的孤兒圖
export function getOrphanDescriptionImages(candidates: Iterable<string>, keptHtml: string | null | undefined): string[] {
  const kept = new Set(extractImageFileNamesFromHtml(keptHtml))
  return [...new Set(candidates)].filter(fileName => !kept.has(fileName))
}
