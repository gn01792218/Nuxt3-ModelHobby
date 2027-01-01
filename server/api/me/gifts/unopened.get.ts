import { requireUser, setNoStore } from '@/server/utils/order'
import { unopenedGiftCountQuery } from '@/server/utils/digitalKit'

// 會員：還沒拆封的禮物數（拆開禮物後重讀紅點用；userId 只取自 token），套件已下架的不算；頁首開頁時改由 /api/me/summary 一起回
export default defineEventHandler(async (event): Promise<{ count: number }> => {
    const user = await requireUser(event)
    setNoStore(event)
    return { count: await unopenedGiftCountQuery(user.id) }
})
