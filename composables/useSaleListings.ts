import useShopAPI from "./api/useShopAPI"

// 模型是否販售中：同一款模型有多件商品時回傳最低價那件；展示頁的販售中按鈕與模型卡片共用
// 每張卡片都會呼叫一次，跟首頁、商店共用同一份公開列表（useListings：同 key 只發一次請求、靜默失敗，按鈕不是必要資訊，失敗就不顯示）
export default () => {
  const { useListings } = useShopAPI()
  const { data } = useListings()
  const lowestByModel = computed(() => getLowestPriceListingByModel(data.value ?? []))

  function getSaleListing(modelId: number) {
    return lowestByModel.value.get(modelId)
  }

  // 上架清單是否已取得：還沒取得（或失敗）時不知道有沒有販售，要依「沒販售」顯示的內容（例如詢問按鈕）先不要出現
  const saleListingsLoaded = computed(() => !!data.value)

  return {
    getSaleListing,
    saleListingsLoaded,
  }
}
