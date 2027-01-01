import { listAdminPokeBoards } from '@/server/utils/pokeGame'
import { setNoStore } from '@/server/utils/order'

// 站長：所有盤面（新的在前），含每個獎項戳中幾個、現在自動發會不會失敗、待處理的中獎數
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    return await listAdminPokeBoards()
})
