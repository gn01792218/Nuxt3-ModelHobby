import { saveShippingFeeTable } from '@/server/utils/shippingFee'
import { parseShippingFeeTable } from '~/utils/shippingFee'

// owner 修改超商運費級距表與取貨方式的啟用（全站一筆）：成功後公開快取自動清除，已成立的訂單不受影響；正在結帳的買家送出時金額不同或取貨方式已關閉會被擋下重新確認
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const table = requireValidInput(parseShippingFeeTable(await readBody(event)))
    return await saveShippingFeeTable(table)
})
