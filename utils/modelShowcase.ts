import { ModelType, type Model } from "~/types/model"
import { NO_SCALE } from "~/utils/modelOption"

export function hasFinishedGallery(model: Model): boolean {
  return !!model.finish_infos?.[0]?.gallery?.length
}

// 模型本身或任一完成作品有掛影片（卡片角落顯示播放圖示）
export function hasModelVideo(model: Pick<Model, 'videos' | 'finish_infos'>): boolean {
  return !!model.videos?.length || !!model.finish_infos?.some(info => info.videos?.length)
}

export function hasFinishedDate(model: Model): boolean {
  return !!model.finish_infos?.[0]?.finished_date
}

// 卡片需要代表圖與完成時間才能正常顯示，兩者缺一都要排除
export function isShowcaseReady(model: Model): boolean {
  return hasFinishedGallery(model) && hasFinishedDate(model)
}

// 展示用名稱：有設定展示名稱就用展示名稱，否則退回中文名稱
export type ModelNameSource = Pick<Model, 'name_zh'> & { display_name?: string | null } //資料庫直接查出的 display_name 可能是 null
export function getModelDisplayName(model: ModelNameSource): string {
  return model.display_name?.trim() || model.name_zh
}

// 首頁展示列表不列入篩選選項的類型（不是自己組裝的模型創作）
export const SHOWCASE_EXCLUDED_TYPES: string[] = [ModelType.工具, ModelType.顏料, ModelType.成品模型]

export declare interface ModelInfoTag {
  label: string //例如「品牌」
  value: string
  query?: Record<string, string> //帶到首頁展示列表的篩選條件；首頁不提供該篩選時不帶（只顯示不連結）
}

// 展示頁標題下的模型資訊標籤：品牌、比例、類型、題材，沒填或「無比例」不顯示
export function getModelInfoTags(model: Pick<Model, 'brand' | 'scale' | 'type' | 'theme'>): ModelInfoTag[] {
  const tags: ModelInfoTag[] = []
  if (model.brand) tags.push({ label: '品牌', value: model.brand, query: { brand: model.brand } })
  if (model.scale && model.scale !== NO_SCALE) tags.push({ label: '比例', value: model.scale, query: { scale: model.scale } })
  if (model.type) tags.push({ label: '類型', value: model.type, query: SHOWCASE_EXCLUDED_TYPES.includes(model.type) ? undefined : { type: model.type } })
  if (model.theme) tags.push({ label: '題材', value: model.theme, query: { theme: model.theme } })
  return tags
}
