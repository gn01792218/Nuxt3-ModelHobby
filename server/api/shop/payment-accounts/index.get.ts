import { setNoStore } from '@/server/utils/order'
import { getPaymentAccountSetting } from '@/server/utils/paymentAccountAdmin'

// 站長的收款帳號清單：附上待匯款訂單數，讓站長切換或修改前知道會影響幾筆；買家只能在自己待匯款的訂單頁看到使用中那組
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    return await getPaymentAccountSetting()
})
