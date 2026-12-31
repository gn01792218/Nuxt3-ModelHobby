import type { Model } from "~/types/model"

export type ModelFilterField = "brand" | "type" | "scale" | "theme"

export interface ModelFilterCriteria {
  brand?: string
  type?: string
  scale?: string
  theme?: string
}

export function filterModelsByCriteria(models: Model[], criteria: ModelFilterCriteria): Model[] {
  return models.filter((model) => {
    const matchBrand = criteria.brand ? model.brand === criteria.brand : true
    const matchType = criteria.type ? model.type === criteria.type : true
    const matchScale = criteria.scale ? model.scale === criteria.scale : true
    const matchTheme = criteria.theme ? model.theme === criteria.theme : true
    return matchBrand && matchType && matchScale && matchTheme
  })
}

// 從 models 裡實際出現過的值，依 allOptions 既定順序過濾出子集合
export function presentOptions(models: Model[], field: ModelFilterField, allOptions: string[]): string[] {
  const present = new Set(models.map((model) => model[field]).filter(Boolean) as string[])
  return allOptions.filter((option) => present.has(option))
}

// 選項清單會隨來源縮小（例如切換分頁）時，保留目前已選的值，避免下拉選單顯示空白、使用者看不出還套著條件
export function withSelectedOption(options: string[], selected: string): string[] {
  return !selected || options.includes(selected) ? options : [...options, selected]
}

// 從選項清單中排除指定值，用於篩選面板不想讓使用者選到的選項（例如非模型創作的類型）
export function excludeOptions(options: string[], excluded: string[]): string[] {
  if (!excluded.length) return options
  const excludedSet = new Set(excluded)
  return options.filter((option) => !excludedSet.has(option))
}
