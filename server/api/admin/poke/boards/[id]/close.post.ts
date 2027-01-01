import { closePokeBoard, listAdminPokeBoards, requirePokeBoard } from '@/server/utils/pokeGame'
import { setNoStore } from '@/server/utils/order'

// 站長：提早結束開放中的盤面（還沒戳的洞不再能戳）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    await closePokeBoard(await requirePokeBoard(event))
    return await listAdminPokeBoards()
})
