import type { Model } from "~/types/model"
import { seededPick } from "~/utils/seededRandom"

// 依 type/brand/scale 找出跟 currentModel 相同的其他模型，依 seed 隨機取 limit 筆（同一個 seed 結果固定，SSR 與瀏覽器一致）
export function pickRelatedModels(
  models: Model[],
  currentModel: Model | undefined,
  field: "type" | "brand" | "scale",
  seed: number,
  limit = 10
): Model[] {
  if (!currentModel?.[field]) return []
  const related = models.filter(
    (model) => model.id !== currentModel.id && model[field] === currentModel[field]
  )
  return seededPick(related, limit, seed)
}
