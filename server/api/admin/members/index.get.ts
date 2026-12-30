import { listAdminMembers } from '@/server/utils/memberAdmin'
import { setNoStore } from '@/server/utils/order'

// 會員清單（限站長）：所有註冊帳號與成交、優惠券、收藏統計；含 Email 等個資，不快取
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    return await listAdminMembers()
})
