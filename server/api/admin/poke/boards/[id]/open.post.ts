import { listAdminPokeBoards, openPokeBoard, requirePokeBoard } from '@/server/utils/pokeGame'
import { setNoStore } from '@/server/utils/order'

// 站長：開盤（隨機把獎品排進洞裡；同時只能有一盤開放中）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    await openPokeBoard(await requirePokeBoard(event))
    return await listAdminPokeBoards()
})
