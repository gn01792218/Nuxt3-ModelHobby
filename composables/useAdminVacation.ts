import useShopAPI from '~/composables/api/useShopAPI'
import { getVacationAdminNotes, type AdminVacationSetting } from '~/utils/shopVacation'

// 後台的休假設定（站長）：賣場設定選單、賣場管理與訂單管理頁上方的提示、休假設定彈窗共用同一份狀態
export default function useAdminVacation() {
  const { getAdminVacation } = useShopAPI()
  const setting = useState<AdminVacationSetting | null>('admin-shop-vacation', () => null)
  //休假設定彈窗放在提示元件 VacationAdminAlert 裡，選單或其他按鈕改這個狀態就能打開
  const showModal = useState('admin-shop-vacation-modal', () => false)
  const notes = computed(() => setting.value ? getVacationAdminNotes(setting.value) : [])
  async function load() {
    const latest = await getAdminVacation()
    if (latest) setting.value = latest
    return latest
  }
  return { setting, showModal, notes, load }
}
