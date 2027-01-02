import { Authority } from '~/types/Auth'
import { describeFestivalGiftEndingSoon } from '~/utils/festivalGift'
import useFestivalGiftNotice from '~/composables/useFestivalGiftNotice'
import usePokeNotice from '~/composables/usePokeNotice'
import usePokeNavDot from '~/composables/usePokeNavDot'
import { POKE_PAGE_PATH } from '~/utils/pokeGame'

export interface SiteNavItem {
  label: string
  to: string
  icon: string
  authority: Authority
  dot?: string //顯示紅點時給報讀用的說明（例如「快戳完了」）
}

export interface SiteNavGroup {
  label: string
  items: SiteNavItem[]
}

// 頁首主選單：所有人都看得到的項目；MEMBER 項目未登入時隱藏、SUPER 項目只有站長看得到
const MAIN_NAVS: SiteNavItem[] = [
  { label: '首頁', to: '/', icon: 'i-heroicons-home-solid', authority: Authority.All },
  { label: '商店', to: '/shop', icon: 'i-heroicons-shopping-bag-solid', authority: Authority.All },
  { label: '創作者', to: '/creator', icon: 'i-heroicons-paint-brush-solid', authority: Authority.All },
]

// 洞洞樂：站長在後台開放後才出現在主選單與頭像選單（頭像選單旁顯示剩幾次）
const POKE_NAV: SiteNavItem = { label: '洞洞樂', to: POKE_PAGE_PATH, icon: 'i-heroicons-squares-plus-solid', authority: Authority.All }
const POKE_MEMBER_LINK: SiteNavItem = { ...POKE_NAV, authority: Authority.MEMBER }

// 頁首右側的購物車按鈕（未登入也看得到，元件是 components/MyHeader/CartButton.vue）
const CART_NAV: SiteNavItem = { label: '購物車', to: '/shop/cart', icon: 'i-heroicons-shopping-cart', authority: Authority.All }

// 頭像選單裡的會員頁面（只有登入後才會出現頭像選單）
const MEMBER_LINKS: SiteNavItem[] = [
  { label: '會員資料', to: '/User/Profile', icon: 'i-heroicons-user-circle-solid', authority: Authority.MEMBER },
  { label: '我的收藏', to: '/User/WishList', icon: 'i-heroicons-heart-solid', authority: Authority.MEMBER },
  { label: '我的訂單', to: '/User/Orders', icon: 'i-heroicons-receipt-percent-solid', authority: Authority.MEMBER },
  { label: '優惠券與購物金', to: '/User/Coupons', icon: 'i-heroicons-ticket-solid', authority: Authority.MEMBER },
  { label: '我的禮物', to: '/User/Gifts', icon: 'i-heroicons-gift-solid', authority: Authority.MEMBER },
]

// 站長後台頁面（分組）：頁首「後台」選單與後台頁面的側邊欄共用
const OWNER_NAV_GROUPS: SiteNavGroup[] = [
  {
    label: '網站',
    items: [
      { label: '網站設定', to: '/User/MyModel/SiteSettings', icon: 'i-heroicons-cog-6-tooth-solid', authority: Authority.SUPER },
      { label: '頻道設定', to: '/User/MyModel/Creators', icon: 'i-heroicons-paint-brush-solid', authority: Authority.SUPER },
      { label: '瀏覽統計', to: '/User/MyModel/Analytics', icon: 'i-heroicons-chart-bar-solid', authority: Authority.SUPER },
    ],
  },
  {
    label: '模型',
    items: [
      { label: '我的模型', to: '/User/MyModel', icon: 'i-heroicons-cube-solid', authority: Authority.SUPER },
      { label: '模型選項設定', to: '/User/MyModel/ModelOptions', icon: 'i-heroicons-tag-solid', authority: Authority.SUPER },
    ],
  },
  {
    label: '商店',
    items: [
      { label: '賣場管理', to: '/User/MyModel/Shop', icon: 'i-heroicons-building-storefront-solid', authority: Authority.SUPER },
      { label: '訂單管理', to: '/User/MyModel/Orders', icon: 'i-heroicons-clipboard-document-list-solid', authority: Authority.SUPER },
      { label: '優惠券管理', to: '/User/MyModel/Coupons', icon: 'i-heroicons-ticket-solid', authority: Authority.SUPER },
      { label: '加購活動', to: '/User/MyModel/AddOns', icon: 'i-heroicons-gift-solid', authority: Authority.SUPER },
      { label: '浮水印設定', to: '/User/MyModel/Watermark', icon: 'i-heroicons-sparkles-solid', authority: Authority.SUPER },
    ],
  },
  {
    label: '會員',
    items: [
      { label: '會員管理', to: '/User/MyModel/Members', icon: 'i-heroicons-users-solid', authority: Authority.SUPER },
      { label: '數位套件', to: '/User/MyModel/DigitalKits', icon: 'i-heroicons-cube-transparent-solid', authority: Authority.SUPER },
      { label: '節慶禮', to: '/User/MyModel/FestivalGifts', icon: 'i-heroicons-sparkles-solid', authority: Authority.SUPER },
      { label: '洞洞樂', to: '/User/MyModel/PokeGame', icon: 'i-heroicons-squares-plus-solid', authority: Authority.SUPER },
    ],
  },
  {
    label: '工具',
    items: [
      { label: '圖片清理', to: '/User/MyModel/ImageCleanup', icon: 'i-heroicons-photo-solid', authority: Authority.SUPER },
    ],
  },
]

// 頁首導覽資料與「目前頁面」判斷：網址跟項目完全相同才亮，進到子頁面（例如商品詳細頁）時都不亮
export default () => {
  const route = useRoute()
  const { user } = useUser()
  const { isOwner } = useOwner()

  function isVisible(item: SiteNavItem) {
    if (item.authority === Authority.SUPER) return isOwner.value
    if (item.authority === Authority.MEMBER) return !!user.value
    return true
  }

  const { siteSettings } = useSiteSettings()
  const { pokeChances } = usePokeNotice()
  const { pokeAlmostDone } = usePokeNavDot()
  //洞洞樂開放中的盤快戳完時亮紅點
  const mainNavs = computed(() => [...MAIN_NAVS, ...(siteSettings.value.pokeGameEnabled ? [pokeAlmostDone.value ? { ...POKE_NAV, dot: '大獎還在，快戳完了' } : POKE_NAV] : [])].filter(isVisible))
  //頭像選單的洞洞樂：讀到會員摘要的剩餘次數（功能開放中）才出現
  const memberLinks = computed(() => [...MEMBER_LINKS, ...(siteSettings.value.pokeGameEnabled && pokeChances.value !== null ? [POKE_MEMBER_LINK] : [])].filter(isVisible))
  // 頭像選單最上方的節慶禮領取項目：依登入者還沒領的活動動態產生（資料來自 useFestivalGiftNotice），快結束時加上剩幾天
  const { unclaimedFestivalGifts } = useFestivalGiftNotice()
  const festivalLinks = computed<SiteNavItem[]>(() => user.value
    ? unclaimedFestivalGifts.value.map((gift) => {
        const endingSoon = describeFestivalGiftEndingSoon(gift.endsAt)
        return { label: `領取${gift.title}${endingSoon ? `（${endingSoon}）` : ''}`, to: `/gift/${gift.slug}`, icon: 'i-heroicons-sparkles-solid', authority: Authority.MEMBER }
      })
    : [])
  const ownerNavGroups = computed(() => OWNER_NAV_GROUPS
    .map(group => ({ ...group, items: group.items.filter(isVisible) }))
    .filter(group => group.items.length))
  const ownerLinks = computed(() => ownerNavGroups.value.flatMap(group => group.items))
  const activePath = computed(() =>
    findActiveNavPath([...mainNavs.value, CART_NAV, ...memberLinks.value, ...ownerLinks.value].map(item => item.to), route.path),
  )
  function isActive(to: string) {
    return activePath.value === to
  }
  // 目前頁面在頭像選單／後台選單裡時，該選單的按鈕也要亮，讓使用者知道自己在哪一區
  const isMemberActive = computed(() => memberLinks.value.some(link => isActive(link.to)))
  const isOwnerActive = computed(() => ownerLinks.value.some(link => isActive(link.to)))

  return { mainNavs, cartNav: CART_NAV, memberLinks, festivalLinks, ownerNavGroups, isActive, isMemberActive, isOwnerActive }
}
