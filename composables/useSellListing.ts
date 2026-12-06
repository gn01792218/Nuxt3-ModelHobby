import { replaceItemById, upsertItemsById } from "~/utils/replaceItemById"
import type { Listing, SellListingResponse } from "~/types/shop"
import type { PurchaseInfo } from "~/types/purchaseInfo"

// 賣出商品 modal（ShopSellListingModal）的開關狀態與成功後的本地同步：
// 替換商品列表裡的商品，並把原購買紀錄與拆出的已賣出紀錄寫回該模型的購買紀錄
// getListings 回傳要同步的商品列表；getPurchaseInfos 依商品回傳要同步的購買紀錄列表（找不到時回 undefined）
export default (options: {
  getListings: () => Listing[]
  getPurchaseInfos: (listing: Listing) => PurchaseInfo[] | undefined
}) => {
  const sellTarget = ref<Listing | null>(null)
  const showSell = ref(false)

  function openSell(listing: Listing) {
    sellTarget.value = listing
    showSell.value = true
  }

  function onSold({ listing, purchaseInfos }: SellListingResponse) {
    replaceItemById(options.getListings(), listing)
    upsertItemsById(options.getPurchaseInfos(listing), purchaseInfos)
  }

  return {
    sellTarget,
    showSell,
    openSell,
    onSold,
  }
}
