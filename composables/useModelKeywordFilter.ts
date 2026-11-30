import type { Model } from "~/types/model"

export default () => {
  const { converTradictionalToSimple } = useChinessConverter()

  // 比對對象整個轉成字串後比對，除了 Model 也可傳入帶有額外欄位的物件（例如商品的模型＋標題）
  function matchesKeyword(model: object, keyword: string) {
    const modelString = converTradictionalToSimple(JSON.stringify(model).toLocaleLowerCase())
    const keywordArray = converTradictionalToSimple(keyword.trim().toLowerCase()).split(" ") as string[]
    return keywordArray.some(kw => modelString.includes(kw))
  }

  function filterModelsByKeyword(models: Model[], keyword: string) {
    if (!keyword.trim()) return models
    return models.filter((model) => matchesKeyword(model, keyword))
  }

  return {
    //methods
    matchesKeyword,
    filterModelsByKeyword,
  }
}
