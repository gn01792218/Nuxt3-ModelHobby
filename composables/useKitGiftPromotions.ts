import useDigitalKitAPI from '~/composables/api/useDigitalKitAPI'
import { getCartKitPromotions, getListingKitPromotions } from '~/utils/kitCampaign'

// 數位套件「買就送」宣傳：商品卡片、商品頁、購物車與結帳頁共用同一個請求；只在瀏覽器端載入，SSR 與載入失敗時不顯示
export default function useKitGiftPromotions() {
    const { useKitPromotions } = useDigitalKitAPI()
    const { data } = useKitPromotions()
    const promotions = computed(() => data.value ?? [])
    const forListing = (listingId: number) => getListingKitPromotions(promotions.value, listingId)
    const forCart = (listingIds: number[]) => getCartKitPromotions(promotions.value, listingIds)
    return { promotions, forListing, forCart }
}
