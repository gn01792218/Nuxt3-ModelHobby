import { grantKit, requireKit } from '@/server/utils/digitalKit'
import { setNoStore } from '@/server/utils/order'
import { parseKitGiftMessage } from '~/utils/digitalKit'

// 站長：把一盒套件送給勾選的會員（附祝福），新收到的會員寄信通知
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    const kit = requireKit(event)
    const body = await readBody(event).catch(() => null)
    const message = requireValidInput(parseKitGiftMessage(body?.message))
    return await grantKit(kit, body?.userIds, message)
})
