import { grantPokeChances } from '@/server/utils/pokeGame'
import { setNoStore } from '@/server/utils/order'
import { parsePokeChanceGrantInput } from '~/utils/pokeGame'

// 站長：手動發戳洞次數給勾選的會員（只發給 Email 已驗證的帳號）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    return await grantPokeChances(requireValidInput(parsePokeChanceGrantInput(await readBody(event))))
})
