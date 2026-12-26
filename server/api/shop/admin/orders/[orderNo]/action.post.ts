import { serverSupabaseUser } from '#supabase/server'
import { parseOrderNoParam, runOrderAction, setNoStore } from '@/server/utils/order'

// 站長的訂單動作（確認入帳、出貨、面交完成、取消、退款、追加運費、確認補匯、約定面交、備註）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const orderNo = parseOrderNoParam(event)
    setNoStore(event)
    const user = await serverSupabaseUser(event)
    return await runOrderAction(orderNo, user!.id, 'owner', await readBody(event))
})
