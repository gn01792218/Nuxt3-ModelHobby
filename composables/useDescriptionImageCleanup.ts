// 富文本描述（RichTextEditor）插圖會立刻上傳到 R2，這裡追蹤可刪的候選圖片，在表單關閉時清掉孤兒檔
// 候選只有「這次開啟期間編輯器上傳的圖」與「原描述中編輯器上傳的圖」；貼進描述的完成照等共用圖片永遠不在候選內
// 用法：開啟表單時 reset(原描述)、RichTextEditor 的 @image-uploaded 接 onImageUploaded、
//       關閉時 cleanup(要保留的描述)：取消/失敗傳原描述，儲存成功傳新描述
export default () => {
  const { processRemoveFinishInfoImgs } = useS3()
  const candidates = new Set<string>()

  function reset(originalHtml?: string | null) {
    candidates.clear()
    extractUploadedDescriptionImageFileNames(originalHtml).forEach(fileName => candidates.add(fileName))
  }

  function onImageUploaded(fileName: string) {
    candidates.add(fileName)
  }

  function cleanup(keptHtml?: string | null) {
    const orphans = getOrphanDescriptionImages(candidates, keptHtml)
    candidates.clear()
    if (orphans.length) processRemoveFinishInfoImgs([], [], orphans)
  }

  return {
    reset,
    onImageUploaded,
    cleanup,
  }
}
