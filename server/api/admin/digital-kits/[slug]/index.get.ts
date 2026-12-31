import { requireKit } from '@/server/utils/digitalKit'
import { setNoStore } from '@/server/utils/order'

// 站長：套件完整內容（試玩用）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    return requireKit(event)
})
